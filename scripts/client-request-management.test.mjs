import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {test} from 'node:test';
import ts from 'typescript';
import {PGlite} from '@electric-sql/pglite';
import {createDocumentStore} from '../lib/documents/store.mjs';
const require=createRequire(import.meta.url);
const {NextRequest,NextResponse}=require('next/server');
function load(file,deps={}){const code=ts.transpileModule(readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText;const m={exports:{}};new Function('require','module','exports',code)(name=>Object.hasOwn(deps,name)?deps[name]:require(name),m,m.exports);return m.exports;}

test('owner request management protects notes, concurrent replies and status notifications',async t=>{
 const db=new PGlite();await db.exec(readFileSync('db/migrations/015_document_store.sql','utf8'));
 const store=createDocumentStore(async(q,p)=>(await db.query(q,p)).rows);
 const emails=[];let permissionStatus=0,emailFailure=false;let actor={staffId:null,isOwner:true};
 const helpers=load('lib/portal/ticketNotes.ts');
 const route=load('app/api/admin/portal-requests/[id]/route.ts',{
  '@/lib/audit/withActivity':{withActivity:(_route,_method,handler)=>handler},
  '@/lib/portal/ticketNotes':helpers,'@/lib/admin/permissions':{getSessionInfo:()=>actor,requirePermission:async(_req,module,action)=>{assert.equal(module,'clients');assert.equal(action,'edit');return permissionStatus?NextResponse.json({error:'Not allowed'},{status:permissionStatus}):null}},
  '@/lib/sanityServer':{sanityServer:store},'@/lib/sanity.write':{sanityWriteClient:store},
  resend:{Resend:class{emails={send:async message=>{emails.push(message);return emailFailure?{error:{message:'Test delivery error'}}:{data:{id:'test-email'}}}}}},
 });
 const team={authorId:'admin:owner',_key:'team-note',text:'Original team note',createdAt:'2026-01-02T00:00:00.000Z'};
 const reply={_key:'client-reply',text:'Original client reply',authorType:'client',authorName:'Client A',createdAt:'2026-01-03T00:00:00.000Z',replyToKey:'team-note'};
 await store.create({_id:'request-a',_type:'clientPortalTicket',title:'Example <title>',clientEmail:'client@example.test',status:'submitted',updatedAt:'2026-01-01T00:00:00.000Z',adminNotes:'Legacy team note',adminNotesAuthorId:'admin:owner',ticketNotes:[team,reply]});
 await store.create({_id:'not-a-request',_type:'unrelatedDocument',title:'Private'});
 async function call(input,id='request-a',extra={}){return route.PATCH(new NextRequest('https://example.test/api/admin/portal-requests/'+id,{method:'PATCH',headers:{'content-type':'application/json',origin:'https://example.test',...extra},body:typeof input==='string'?input:JSON.stringify(input)}),{params:Promise.resolve({id})})}
 const change=(key,action,expectedText,text)=>({noteChange:{key,action,expectedText,...(text===undefined?{}:{text})}});
 try{
 await t.test('denies unauthenticated, view-only and cross-site writes',async()=>{
  const before=await store.getDocument('request-a');
  for(const status of [401,403]){permissionStatus=status;assert.equal((await call({status:'closed'})).status,status)}permissionStatus=0;
  assert.equal((await call({status:'closed'},'request-a',{origin:'https://evil.example'})).status,403);
  assert.equal((await call({status:'closed'},'request-a',{'sec-fetch-site':'cross-site'})).status,403);
  assert.deepEqual(await store.getDocument('request-a'),before);assert.equal(emails.length,0);
 });
 await t.test('only individual authors can edit or remove notes, with no owner override on team notes',async()=>{
  const notes=[{...team,_key:'owner-note'},{...team,_key:'staff-a-note',authorId:'admin:staff:staff-a'},{...team,_key:'staff-b-note',authorId:'admin:staff:staff-b'},{...team,_key:'unknown-note',authorId:undefined},{...reply,authorId:'client-a'}];
  await store.create({_id:'auth-request',_type:'clientPortalTicket',title:'Auth fixture',status:'submitted',adminNotes:'Unknown legacy note',ticketNotes:notes});
  for(const session of [{staffId:null,isOwner:true},{staffId:'staff-a',isOwner:false},{staffId:'staff-b',isOwner:false}]){
   actor=session;const expected=helpers.teamNoteAuthorId(session);
   for(const action of ['edit','remove'])for(const note of notes){
    await store.patch('auth-request').set({ticketNotes:notes}).commit();
    const response=await call(change(note._key,action,note.text,action==='edit'?'Revised':undefined),'auth-request');
    assert.equal(response.status,note.authorType!=='client'&&note.authorId===expected?200:403,session.staffId+' '+action+' '+note._key);
   }
   assert.equal((await call(change('legacy','remove','Unknown legacy note'),'auth-request')).status,403);
   assert.equal((await call(change('legacy','edit','Unknown legacy note','New text'),'auth-request')).status,403);
   const response=await call({noteText:'A new authored note',authorId:'admin:owner',authorType:'client'},'auth-request');assert.equal(response.status,200);const data=await response.json();assert.equal(data.ticketNotes.at(-1).authorId,expected);assert.equal(data.ticketNotes.at(-1).authorType,'team');
  }
  actor=null;assert.equal((await call({noteText:'No identity'},'auth-request')).status,401);actor={staffId:null,isOwner:true};
 });
 await t.test('validates statuses, booleans, bodies and typed request IDs',async()=>{
  for(const body of [{status:'invented'},{status:null},{status:'closed',notifyClients:'false'},null,[],{},'{bad',change('team-note','edit',team.text,' '),change('team-note','edit',team.text,'x'.repeat(5001)),{...change('team-note','remove',team.text),status:'closed'}])assert.equal((await call(body)).status,400);
  assert.equal((await call({status:'closed'},'missing')).status,404);assert.equal((await call({status:'closed'},'not-a-request')).status,404);assert.equal((await call({status:'closed'},'bad/id')).status,404);
 });
 await t.test('edits old team notes in place and preserves client replies and original dates',async()=>{
  const res=await call(change('team-note','edit',team.text,' Updated <script>note</script> '));assert.equal(res.status,200);
  const doc=await store.getDocument('request-a');const note=doc.ticketNotes[0];assert.equal(note._key,team._key);assert.equal(note.createdAt,team.createdAt);assert.ok(note.editedAt);assert.equal(note.text,'Updated <script>note</script>');assert.deepEqual(doc.ticketNotes[1],reply);assert.equal(doc.status,'submitted');assert.equal(emails.length,0);
 });
 await t.test('rejects stale changes and changes to client replies',async()=>{
  const before=await store.getDocument('request-a');
  assert.equal((await call(change('team-note','edit',team.text,'Stale overwrite'))).status,409);
  assert.equal((await call(change('team-note','remove',team.text))).status,409);
  assert.equal((await call(change('client-reply','edit',reply.text,'Spoofed reply'))).status,403);
  assert.equal((await call(change('client-reply','remove',reply.text))).status,403);
  assert.equal((await call(change('missing-note','remove','text'))).status,404);
  assert.deepEqual(await store.getDocument('request-a'),before);
 });
 await t.test('edits and removes legacy notes without removing replies or their references',async()=>{
  assert.equal((await call(change('legacy','edit','Legacy team note','Revised legacy note'))).status,200);
  assert.equal((await call(change('legacy','remove','Revised legacy note'))).status,200);
  const before=await store.getDocument('request-a');assert.equal(before.adminNotes,null);
  assert.equal((await call(change('team-note','remove','Updated <script>note</script>'))).status,200);
  const after=await store.getDocument('request-a');assert.deepEqual(after.ticketNotes,[reply]);assert.equal(after.ticketNotes[0].replyToKey,'team-note');
  const helper=load('lib/portal/ticketNotes.ts');assert.equal(helper.replyPreview(after.ticketNotes,null,'team-note'),'This team note was removed.');assert.equal(helper.replyPreview(after.ticketNotes,null,'legacy'),'This team note was removed.');assert.equal(emails.length,0);
 });
 await t.test('revision retries preserve a client reply arriving during a team-note edit',async()=>{
  await store.patch('request-a').append('ticketNotes',[team]).commit();const patch=store.patch;let raced=false;
  store.patch=id=>{const p=patch(id),commit=p.commit.bind(p);p.commit=async()=>{if(!raced){raced=true;await patch(id).append('ticketNotes',[{...reply,_key:'concurrent-reply',text:'Arrived while editing'}]).commit()}return commit()};return p};
  try{assert.equal((await call(change('team-note','edit',team.text,'After concurrent reply'))).status,200)}finally{store.patch=patch}
  const doc=await store.getDocument('request-a');assert.ok(doc.ticketNotes.some(n=>n._key==='concurrent-reply'));assert.equal(doc.ticketNotes.find(n=>n._key==='team-note').text,'After concurrent reply');
 });
 await t.test('a concurrent team edit returns a conflict instead of overwriting it',async()=>{
  const patch=store.patch;let raced=false;store.patch=id=>{const p=patch(id),commit=p.commit.bind(p);p.commit=async()=>{if(!raced){raced=true;const d=await store.getDocument(id);await patch(id).set({ticketNotes:d.ticketNotes.map(n=>n._key==='team-note'?{...n,text:'Another editor saved this'}:n)}).commit()}return commit()};return p};
  try{assert.equal((await call(change('team-note','edit','After concurrent reply','Do not overwrite'))).status,409)}finally{store.patch=patch}
  assert.equal((await store.getDocument('request-a')).ticketNotes.find(n=>n._key==='team-note').text,'Another editor saved this');
 });
 await t.test('bulk-compatible updates honor email choice and skip unchanged statuses',async()=>{
  const before=await store.getDocument('request-a');assert.equal((await call({status:'submitted'})).status,200);assert.equal((await store.getDocument('request-a'))._rev,before._rev);assert.equal(emails.length,0);
  assert.equal((await call({status:'completed',notifyClients:false})).status,200);assert.equal(emails.length,0);
  assert.equal((await call({status:'closed'})).status,200);assert.equal(emails.length,1);assert.ok(emails[0].html.includes('Example &lt;title&gt;'));
  assert.equal((await call({status:'closed'})).status,200);assert.equal(emails.length,1);
 });
 await t.test('simultaneous status retries send one email and preserve request notes',async()=>{
  const before=(await store.getDocument('request-a')).ticketNotes;const results=await Promise.all([call({status:'in_progress'}),call({status:'in_progress'})]);assert.deepEqual(results.map(r=>r.status),[200,200]);assert.equal(emails.length,2);assert.deepEqual((await store.getDocument('request-a')).ticketNotes,before);
 });
 await t.test('email delivery errors report a warning after saving the status',async()=>{
  emailFailure=true;const response=await call({status:'completed'});assert.equal(response.status,200);const data=await response.json();assert.equal(data.status,'completed');assert.match(data.emailWarning,/email could not be sent/);assert.equal((await store.getDocument('request-a')).status,'completed');
 });
 }finally{await db.close()}
});
