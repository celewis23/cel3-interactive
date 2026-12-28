import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {randomUUID} from 'node:crypto';
import {test} from 'node:test';
import ts from 'typescript';
import {PGlite} from '@electric-sql/pglite';
import {createDocumentStore} from '../lib/documents/store.mjs';
const require=createRequire(import.meta.url);
function load(file,deps={}){const code=ts.transpileModule(readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText;const m={exports:{}};new Function('require','module','exports',code)(name=>Object.hasOwn(deps,name)?deps[name]:require(name),m,m.exports);return m.exports;}
process.env.PORTAL_SESSION_SECRET='request-reply-test-only-secret';
const auth=load('lib/portal/auth.ts');const helpers=load('lib/portal/ticketNotes.ts');const {NextRequest}=require('next/server');

test('request replies enforce ownership, append atomically and expose stable client-reply alerts',async t=>{
 const db=new PGlite();await db.exec(readFileSync('db/migrations/015_document_store.sql','utf8'));
 const store=createDocumentStore(async(q,p)=>(await db.query(q,p)).rows);const pushes=[];
 const route=load('app/api/portal/tickets/[id]/replies/route.ts',{
  '@/lib/audit/withActivity':{withActivity:(_route,_method,handler)=>handler},'@/lib/portal/auth':auth,'@/lib/portal/ticketNotes':helpers,
  '@/lib/sanityServer':{sanityServer:store},'@/lib/sanity.write':{sanityWriteClient:store},'@/lib/notifications/push':{sendPushNotificationToAudience:async(...args)=>{pushes.push(args)}},
 });
 await store.create({_id:'user-a',_type:'clientPortalUser',name:'Client A',email:'a@example.test',status:'active'});
 await store.create({_id:'user-b',_type:'clientPortalUser',name:'Client B',email:'b@example.test',status:'active'});
 const teamKey=randomUUID();
 await store.create({_id:'ticket-a',_type:'clientPortalTicket',portalUserId:'user-a',title:'Example request',description:'Sample only',status:'waiting_on_client',priority:'medium',adminNotes:'Original legacy note',createdAt:'2026-01-01T00:00:00.000Z',updatedAt:'2026-01-02T00:00:00.000Z',ticketNotes:[{_key:teamKey,text:'Please confirm the sample details',createdAt:'2026-01-02T00:00:00.000Z'}],stripeCustomerId:'private-ref-not-needed-in-reply-response'});
 async function call(input={},user='user-a',id='ticket-a',extra={}){
  const headers={'content-type':'application/json',origin:'https://example.test',...extra};if(user)headers.cookie=`${auth.PORTAL_COOKIE}=${auth.createPortalSessionToken(user,user+'@example.test')}`;
  const request=new NextRequest('https://example.test/api/portal/tickets/'+id+'/replies',{method:'POST',headers,body:typeof input==='string'?input:JSON.stringify(input)});
  return route.POST(request,{params:Promise.resolve({id})});
 }
 try{
 await t.test('rejects unsigned, foreign, suspended and cross-site requests without modifying a ticket',async()=>{
  const before=await store.getDocument('ticket-a');
  assert.equal((await call({text:'No'},null)).status,401);
  assert.equal((await call({text:'No'},'user-b')).status,404);
  assert.equal((await call({text:'No'},'user-a','missing-ticket')).status,404);
  assert.equal((await call({text:'No'},'user-a','ticket-a',{origin:'https://evil.example'})).status,403);
  await store.patch('user-a').set({status:'suspended'}).commit();assert.equal((await call({text:'No'})).status,401);await store.patch('user-a').set({status:'active',mustChangePassword:true}).commit();assert.equal((await call({text:'No'})).status,403);await store.patch('user-a').set({mustChangePassword:false}).commit();
  assert.deepEqual(await store.getDocument('ticket-a'),before);assert.equal(pushes.length,0);
 });
 await t.test('validates empty, large, malformed and nonexistent parent notes',async()=>{
  for(const input of [{text:' '},{text:'x'.repeat(5001)},{text:'yes',replyToKey:'missing'},{text:'yes',replyId:'not-a-uuid'},'{bad'])assert.equal((await call(input)).status,400);
  assert.equal((await call({text:'x'.repeat(33000)})).status,413);
  assert.equal((await call({text:'yes'},'user-a','ticket-a',{'content-type':'text/plain'})).status,415);
 });
 let replyId;
 await t.test('records a client author and note reference without accepting role/status/owner spoofing',async()=>{
  replyId=randomUUID();const response=await call({text:'Confirmed <script>sample</script>',replyToKey:teamKey,replyId,authorType:'team',authorId:'user-b',portalUserId:'user-b',status:'closed'});
  assert.equal(response.status,201);const data=await response.json();assert.equal(data.status,'waiting_on_client');assert.equal(data.stripeCustomerId,undefined);assert.equal(data.portalUserId,undefined);
  const stored=await store.getDocument('ticket-a');assert.equal(stored.portalUserId,'user-a');assert.equal(stored.adminNotes,'Original legacy note');assert.equal(stored.ticketNotes[0].text,'Please confirm the sample details');
  const reply=stored.ticketNotes.at(-1);assert.equal(reply.authorType,'client');assert.equal(reply.authorId,'user-a');assert.equal(reply.authorName,'Client A');assert.equal(reply.replyToKey,teamKey);assert.equal(reply.text,'Confirmed <script>sample</script>');assert.equal(pushes.length,1);assert.equal(pushes[0][0].tag,`client-request-reply:ticket-a:${replyId}`);
 });
 await t.test('network retries are idempotent and never send a duplicate alert',async()=>{
  assert.equal((await call({text:'Confirmed <script>sample</script>',replyToKey:teamKey,replyId})).status,200);
  assert.equal((await call({text:'Changed',replyToKey:teamKey,replyId})).status,409);assert.equal(pushes.length,1);
  assert.equal((await call({text:'Self-reply',replyToKey:replyId})).status,400);
 });
 await t.test('concurrent replies preserve both replies, existing team notes and legacy context',async()=>{
  const results=await Promise.all([call({text:'First follow-up',replyId:randomUUID(),replyToKey:'legacy'}),call({text:'Second follow-up',replyId:randomUUID()})]);assert.deepEqual(results.map(r=>r.status),[201,201]);
  const stored=await store.getDocument('ticket-a');assert.equal(stored.ticketNotes.length,4);assert.equal(stored.adminNotes,'Original legacy note');assert.equal(stored.status,'waiting_on_client');
  assert.ok(stored.ticketNotes.some(n=>n.text==='First follow-up'&&n.replyToKey==='legacy'));assert.ok(stored.ticketNotes.some(n=>n.text==='Second follow-up'));
 });
 await t.test('owner feed includes replies to an old request with stable event IDs and no team-note alerts',async()=>{
  const feed=load('app/api/admin/notifications/feed/route.ts',{'@/lib/admin/auth':{COOKIE_NAME:'admin',verifySessionToken:()=>({step:'full'})},'@/lib/sanityServer':{sanityServer:store},'@/lib/gmail/api':{listThreads:async()=>({threads:[]})},'@/lib/messaging/service':{listUnreadMessageNotifications:async()=>[]}});
  const request=new NextRequest('https://example.test/api/admin/notifications/feed?kind=client_request',{headers:{cookie:'admin=test'}});
  const first=await(await feed.GET(request)).json(),second=await(await feed.GET(request)).json();
  const replies=first.notifications.filter(n=>n.key.startsWith('client_request_reply:'));assert.equal(replies.length,3);assert.ok(replies.every(n=>n.href==='/admin/portal-requests?requestId=ticket-a'));assert.deepEqual(first,second);assert.ok(!replies.some(n=>n.key.includes(teamKey)));
 });
 await t.test('legacy requests without a note array accept replies without losing the original note',async()=>{
  await store.create({_id:'ticket-legacy',_type:'clientPortalTicket',portalUserId:'user-a',title:'Legacy request',status:'submitted',adminNotes:'Original note',ticketNotes:null});
  const response=await call({text:'Reply to the original note',replyToKey:'legacy'},'user-a','ticket-legacy');
  assert.equal(response.status,201);const data=await response.json();assert.equal(data.adminNotes,'Original note');assert.equal(data.ticketNotes.length,1);assert.equal(data.ticketNotes[0].replyToKey,'legacy');
 });
 await t.test('owner notes keep their team author and status emails escape client replies',async()=>{
  const emails=[];
  await store.patch('ticket-a').set({clientEmail:'a@example.test'}).commit();
  const admin=load('app/api/admin/portal-requests/[id]/route.ts',{
   '@/lib/audit/withActivity':{withActivity:(_route,_method,handler)=>handler},'@/lib/portal/ticketNotes':helpers,'@/lib/admin/permissions':{getSessionInfo:()=>({staffId:null,isOwner:true}),requirePermission:async()=>null},
   '@/lib/sanityServer':{sanityServer:store},'@/lib/sanity.write':{sanityWriteClient:store},resend:{Resend:class{emails={send:async email=>{emails.push(email);return {}}}}},
  });
  const response=await admin.PATCH(new NextRequest('https://example.test/api/admin/portal-requests/ticket-a',{method:'PATCH',headers:{'content-type':'application/json'},body:JSON.stringify({status:'in_progress',noteText:'Thanks for confirming'})}),{params:Promise.resolve({id:'ticket-a'})});
  assert.equal(response.status,200);assert.equal((await store.getDocument('ticket-a')).ticketNotes.at(-1).authorType,'team');assert.equal(emails.length,1);assert.ok(emails[0].html.includes('&lt;script&gt;sample&lt;/script&gt;'));assert.ok(!emails[0].html.includes('<script>'));assert.ok(emails[0].text.includes('Client reply: Confirmed'));assert.ok(emails[0].text.includes('Original legacy note'));
 });
 await t.test('ownership changes during a write are rechecked on retry',async()=>{
  const patch=store.patch;let moved=false;
  store.patch=id=>{const p=patch(id);const commit=p.commit.bind(p);p.commit=async()=>{if(id==='ticket-a'&&!moved){moved=true;await patch(id).set({portalUserId:'user-b'}).commit()}return commit()};return p};
  const count=(await store.getDocument('ticket-a')).ticketNotes.length;assert.equal((await call({text:'Should not append'})).status,404);assert.equal((await store.getDocument('ticket-a')).ticketNotes.length,count);store.patch=patch;
 });
 await t.test('background polling cannot replace a newly saved reply with older data',()=>{
  const current={_id:'ticket-a',updatedAt:'2026-12-26T12:00:00Z',text:'new'};assert.deepEqual(helpers.mergeRequestUpdates([current],[{...current,updatedAt:'2026-12-26T11:00:00Z',text:'old'}]),[current]);
  assert.equal(helpers.replyPreview([{_key:teamKey,text:'team text'}],'legacy text',teamKey),'team text');assert.equal(helpers.replyPreview([],'legacy text','legacy'),'legacy text');
 });
 }finally{await db.close()}
});
