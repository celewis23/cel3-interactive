import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {test} from 'node:test';
import ts from 'typescript';
import {PGlite} from '@electric-sql/pglite';
import {createDocumentStore} from '../lib/documents/store.mjs';
const require=createRequire(import.meta.url);
function load(file,deps={}){const code=ts.transpileModule(readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText;const m={exports:{}};new Function('require','module','exports',code)(name=>Object.hasOwn(deps,name)?deps[name]:require(name),m,m.exports);return m.exports;}
process.env.ADMIN_SESSION_SECRET='note-authorship-admin-test-only';process.env.PORTAL_SESSION_SECRET='note-authorship-portal-test-only';
const auth=load('lib/admin/auth.ts'),portalAuth=load('lib/portal/auth.ts'),helpers=load('lib/portal/ticketNotes.ts');const {NextRequest}=require('next/server');

test('signed identities enforce note authorship and owner-only client-note deletion',async t=>{
 const db=new PGlite();await db.exec(readFileSync('db/migrations/015_document_store.sql','utf8'));const store=createDocumentStore(async(q,p)=>(await db.query(q,p)).rows);
 const permissions=load('lib/admin/permissions.ts',{'@/lib/admin/auth':auth,'@/lib/sanityServer':{sanityServer:store}});
 const deps={'@/lib/admin/permissions':permissions,'@/lib/portal/ticketNotes':helpers,'@/lib/sanityServer':{sanityServer:store},'@/lib/sanity.write':{sanityWriteClient:store},'@/lib/audit/withActivity':{withActivity:(_r,_m,h)=>h},resend:{Resend:class{emails={send:async()=>{throw Error('Note changes must not send email')}}}}};
 const route=load('app/api/admin/portal-requests/[id]/route.ts',deps),list=load('app/api/admin/portal-requests/route.ts',deps);
 await store.create({_id:'editor-role',_type:'staffRole',slug:'editor',permissions:{clients:{view:true,edit:true}}});await store.create({_id:'owner-role',_type:'staffRole',slug:'owner',permissions:{clients:{view:true,edit:true}}});
 const tokens={owner:auth.createSessionToken('full'),a:auth.createStaffSessionToken('staff-a','editor'),b:auth.createStaffSessionToken('staff-b','owner')};
 const client={_key:'client-note',authorType:'client',authorId:'client-a',text:'Client original',createdAt:'2026-01-01T00:00:00Z'};
 const notes=[{_key:'owner-note',authorType:'team',authorId:'admin:owner',text:'Owner note',createdAt:'2026-01-01T00:00:00Z'},{_key:'staff-note',authorType:'team',authorId:'admin:staff:staff-a',text:'Staff note',createdAt:'2026-01-01T00:00:00Z'},client];
 await store.create({_id:'ticket-auth',_type:'clientPortalTicket',title:'Auth fixture',status:'submitted',ticketNotes:notes});
 const input=(key,action,text)=>({noteChange:{key,action,expectedText:text,...(action==='edit'?{text:'Updated by author'}:{})}});
 async function patch(body,who='owner',cookie){return route.PATCH(new NextRequest('https://example.test/api/admin/portal-requests/ticket-auth',{method:'PATCH',headers:{origin:'https://example.test','content-type':'application/json',cookie:cookie??`${auth.COOKIE_NAME}=${tokens[who]}`},body:JSON.stringify(body)}),{params:Promise.resolve({id:'ticket-auth'})})}
 try{
 await t.test('a client portal cookie cannot call owner note APIs, including override',async()=>{
  const cookie=`${portalAuth.PORTAL_COOKIE}=${portalAuth.createPortalSessionToken('client-a','a@example.test')}`;
  for(const action of ['edit','remove','override-remove'])assert.equal((await patch(input('owner-note',action,'Owner note'),'owner',cookie)).status,401);
  assert.equal((await patch(input('client-note','override-remove','Client original'),'owner',cookie)).status,401);
  assert.deepEqual((await store.getDocument('ticket-auth')).ticketNotes,notes);
 });
 await t.test('owner cannot edit staff notes; staff cannot change owner or other staff notes',async()=>{
  assert.equal((await patch(input('staff-note','edit','Staff note'))).status,403);
  for(const actor of ['a','b'])for(const action of ['edit','remove'])assert.equal((await patch(input('owner-note',action,'Owner note'),actor)).status,403);
  assert.equal((await patch(input('staff-note','remove','Staff note'),'b')).status,403);
  assert.equal((await patch(input('staff-note','edit','Staff note'),'a')).status,200);
 });
 await t.test('server stamps the signed author and ignores forged identity fields',async()=>{
  const response=await patch({noteText:'Created by A',authorId:'admin:owner',authorType:'client'},'a');assert.equal(response.status,200);const note=(await response.json()).ticketNotes.at(-1);assert.equal(note.authorId,'admin:staff:staff-a');assert.equal(note.authorType,'team');
  assert.equal((await patch(input(note._key,'edit',note.text),'b')).status,403);
  assert.equal((await patch(input(note._key,'remove',note.text),'a')).status,200);
 });
 await t.test('normal edit/remove never changes a client note, even for the owner',async()=>{
  for(const who of ['owner','a','b'])for(const action of ['edit','remove'])assert.equal((await patch(input('client-note',action,'Client original'),who)).status,403);
 });
 await t.test('only the real owner can override, with stale-text protection and no team-note bypass',async()=>{
  for(const who of ['a','b'])assert.equal((await patch(input('client-note','override-remove','Client original'),who)).status,403);
  assert.equal((await patch(input('staff-note','override-remove','Updated by author'))).status,403);
  assert.equal((await patch(input('client-note','override-remove','Stale text'))).status,409);
  const before=await store.getDocument('ticket-auth');const response=await patch(input('client-note','override-remove','Client original'));assert.equal(response.status,200);const after=await store.getDocument('ticket-auth');assert.deepEqual(after.ticketNotes,before.ticketNotes.filter(n=>n._key!=='client-note'));assert.equal(after.status,before.status);
 });
 await t.test('request lists return the current signed identity, not an editable role label',async()=>{
  for(const [who,id] of [['owner','admin:owner'],['a','admin:staff:staff-a'],['b','admin:staff:staff-b']]){const response=await list.GET(new NextRequest('https://example.test/api/admin/portal-requests',{headers:{cookie:`${auth.COOKIE_NAME}=${tokens[who]}`}}));assert.equal(response.status,200);assert.equal((await response.json()).noteAuthorId,id)}
 });
 }finally{await db.close()}
});
