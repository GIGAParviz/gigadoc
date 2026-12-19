import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,readFileSync,writeFileSync,mkdirSync,rmSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {act} from '../../scripts/factory/host.mjs'
import {summary} from '../../scripts/factory/reporter.mjs'
import {createHash} from 'node:crypto'
import {viewer,poll} from '../../scripts/factory/controls.mjs'
import {read,runtime} from '../../scripts/factory/store.mjs'
import {spawnSync,execFileSync} from 'node:child_process'

function setup(t){
 const root=mkdtempSync(join(tmpdir(),'factory-host-'))
 t.after(()=>rmSync(root,{recursive:true,force:true}))
 const p=JSON.parse(readFileSync(new URL('../../examples/factory/workshop.json',import.meta.url)))
 p.approvals={design:'design reference',plan:'scope ref',run:'host authorization',agents:true}
 p.capabilities={tools:true,slots:2,agents:true}
 const runId='RUN-0042'
 let n=0,s
 const step=(command,input={})=>s=act(root,runId,command,{operationId:'op'+(++n),expectedRevision:s?.revision??0,...input})
 function proof(id,content,exitCode=0){
  const dir=join(runtime(root),'runs',runId,'evidence')
  mkdirSync(dir,{recursive:true})
  const artifact=id+'-'+n+'.txt'
  writeFileSync(join(dir,artifact),content)
  return {id,procedure:'Capture fixture output',artifact,exitCode,outcome:exitCode?'FAIL':'PASS'}
 }
 function submit(content,failed=false){
  const claim=s.tasks[0].claim
  return step('submit',{...claim,claimId:claim.id,taskId:p.tasks[0].id,verified:true,checks:[proof('AC-002',content,failed?1:0)],...(failed?{failure:{code:'E02',reason:'Repeat return failed'}}:{})})
 }
 return {root,p,step,submit,proof,runId}
}
test('real viewer snapshot, disconnected controls and acknowledged pause',async t=>{
 const {root,p,step,runId}=setup(t)
 const started=step('start',p)
 const server=await viewer(root,runId)
 t.after(()=>server.close())
 const state=async()=>await (await fetch(server.url+'state')).json()
 assert.equal((await state()).writable,false)
 poll(root,started,{})
 const live=await state()
 assert.equal(live.state.project,p.project)
 assert.equal(live.writable,true)
 const html=await (await fetch(server.url)).text()
 assert.match(html,/GIGaDoc/)
 const csrf=html.match(/name="csrf" content="(\w+)"/)?.[1]
 assert.ok(csrf)
 const res=await fetch(server.url+'control',{method:'POST',headers:{Origin:new URL(server.url).origin,'Content-Type':'application/json','x-factory-token':csrf},body:JSON.stringify({command:'pause',expectedRevision:1,runId})})
 assert.equal(res.status,202)
 const req=poll(root,started,{})
 assert.equal(req.status,'pending')
 assert.throws(()=>poll(root,started,{id:req.id,status:'accepted'}))
 const stopped=step('pause')
 poll(root,stopped,{id:req.id,status:'accepted'})
 assert.equal((await state()).control.status,'accepted')
 assert.equal(step('resume',{verified:true}).status,'running')
})
test('scope drift and modified artifacts fail closed',t=>{
 const {root,p,step,submit,runId}=setup(t)
 step('start',p);step('next',{worker:'dev'})
 writeFileSync(join(root,'outside.txt'),'unplanned')
 assert.throws(()=>submit('proof'),/Unapproved/)
 rmSync(join(root,'outside.txt'))
 submit('proof')
 const path=join(runtime(root),'runs',runId,'evidence','AC-002-3.txt')
 writeFileSync(path,'modified')
 step('pause')
 assert.throws(()=>step('resume',{verified:true}),/Evidence changed/)
 assert.equal(read(root).status,'paused')
})
test('kickoff requires real documents',t=>{
 const {p,step}=setup(t)
 p.kickoff=true;p.approvals.docs='claims complete'
 assert.equal(step('start',p).gates.G1.status,'BLOCKED')
})
test('a modified frozen scenario cannot silently pass the next gate',t=>{
 const {root,p,step}=setup(t)
 const dir='.gigadoc/factory/scenarios'
 mkdirSync(join(root,dir),{recursive:true})
 const file=dir+'/return.json'
 writeFileSync(join(root,file),'original')
 p.scenarios[0].file=file
 p.scenarios[0].fingerprint=createHash('sha256').update('original').digest('hex')
 step('start',p)
 writeFileSync(join(root,file),'weakened')
 assert.throws(()=>step('next',{worker:'dev'}),/Frozen scenario mismatch/)
})
test('Workshop replay from tagged stages', {skip:!process.env.GIGADOC_WORKSHOP},t=>{
 const {root,p,step,submit,proof}=setup(t)
 const source=process.env.GIGADOC_WORKSHOP
 const src=join(root,'src/equipment.mjs')
 mkdirSync(join(root,'src'))
 const load=tag=>writeFileSync(src,execFileSync('git',['-C',source,'show',tag+':src/equipment.mjs']))
 const data=mkdtempSync(join(tmpdir(),'factory-data-'))
 t.after(()=>rmSync(data,{recursive:true,force:true}))
 const cli=(...args)=>spawnSync(process.execPath,[src,...args],{cwd:data,encoding:'utf8'})
 const ok=(...args)=>{const r=cli(...args);assert.equal(r.status,0,r.stderr);return r.stdout.trim()}
 load('stage-1')
 ok('register','EQ-001','Drill');ok('register','EQ-002','Saw')
 load('stage-2')
 assert.match(ok('list'),/Drill/)
 const a=ok('lend','EQ-001','Ali').match(/Loan ID: (\d+)/)[1]
 ok('return','EQ-001',a)
 const b=ok('lend','EQ-001','Zahra').match(/Loan ID: (\d+)/)[1]
 const history=ok('history')
 p.tasks[0].paths=['src/equipment.mjs']
 step('start',p)
 step('next',{worker:'dev'})
 const failed=cli('return','EQ-001',a)
 assert.notEqual(failed.status,0)
 submit(failed.stderr,true)
 step('retry',{taskId:'TASK-13',hypothesis:'Closed loan rejected before matching original loan ID'})
 step('next',{worker:'dev'})
 load('stage-3')
 function verify(){
  ok('return','EQ-001',a)
  assert.notEqual(cli('return','EQ-002',a).status,0)
  const after=ok('history')
  assert.equal(history,after)
  assert.ok(after.includes(b+'\tEQ-001\tZahra\topen'))
  return after
 }
 submit(verify())
 for(const worker of ['qa-01','reviewer','integrator']){
  step('next',{worker});submit(verify())
 }
 step('submit',{taskId:'TASK-13',sync:true,verified:true})
 const s=step('submit',{gate:'G6',worker:'host',verified:true,checks:[proof('AC-002',verify())]})
 assert.equal(s.gates.G6.status,'PASS')
 assert.equal(s.tasks[0].repairs,1)
})
test('linked claim binds to its own workspace and verified merge',t=>{
 const {root,p,step,submit}=setup(t)
 const git=(...args)=>execFileSync('git',['-C',root,...args],{stdio:'pipe'})
 git('init')
 git('-c','user.name=Test','-c','user.email=test@example.org','commit','--allow-empty','-m','base')
 const linked=mkdtempSync(join(tmpdir(),'linked-worker-'))
 t.after(()=>rmSync(linked,{recursive:true,force:true}))
 git('worktree','add','--detach',linked)
 p.tasks[0].paths=['src'];p.capabilities.worktrees=true
 p.approvals.worktrees=true
 step('start',p)
 assert.throws(()=>step('next',{worker:'dev',workspace:root}),/distinct/)
 step('next',{worker:'dev',workspace:linked})
 mkdirSync(join(linked,'src'))
 writeFileSync(join(linked,'src/loans.js'),'fix')
 submit('dev')
 for(const worker of ['qa-01','reviewer']){
  step('next',{worker});submit(worker)
 }
 step('next',{worker:'integrator'})
 assert.throws(()=>submit('missing'),/Merge the reviewed change/)
 mkdirSync(join(root,'src'))
 writeFileSync(join(root,'src/loans.js'),'fix')
 writeFileSync(join(root,'src/extra'),'unreviewed')
 assert.throws(()=>submit('extra'),/Merge the reviewed/)
 rmSync(join(root,'src/extra'))
 assert.equal(submit('merged').pendingSync.taskId,'TASK-13')
 assert.equal(step('submit',{taskId:'TASK-13',verified:true,sync:true}).status,'verifying')
})
test('private task context excludes scenarios and non-Git originals are retrievable',t=>{
 const {root,p,step,runId}=setup(t)
 mkdirSync(join(root,'src'))
 writeFileSync(join(root,'src/loans.js'),'original')
 const dir=join(runtime(root),'runs',runId)
 step('start',p)
 const s=step('next',{worker:'dev'})
 const id=s.tasks[0].claim.id
 const packet=JSON.parse(readFileSync(join(dir,'context',id+'.json')))
 assert.equal(packet.taskId,'TASK-13')
 assert.equal(packet.scenarios,undefined)
 const idx=JSON.parse(readFileSync(join(dir,'backups',id+'.json')))
 assert.equal(readFileSync(join(dir,'backups',idx['src/loans.js'].split(':')[0]),'utf8'),'original')
})
test('registry, evidence and changed checkout block premature release',t=>{
 const {root,p,step,submit}=setup(t)
 mkdirSync(join(root,'.agent'))
 const tasks=join(root,'.agent/TASKS.md')
 writeFileSync(tasks,'## Task TASK-13\n- Status: in-progress\n- Evidence: pending\n')
 step('start',p)
 for(const worker of ['dev','qa-01','reviewer','integrator']){step('next',{worker});submit(worker)}
 const sync=()=>step('submit',{taskId:'TASK-13',verified:true,sync:true})
 assert.throws(sync,/registry/)
 writeFileSync(tasks,'## Task TASK-13\n- Status: done\n- Evidence: AC-002 observed\n')
 assert.equal(sync().status,'verifying')
 writeFileSync(join(root,'unexpected'),'external change')
 assert.throws(()=>step('submit',{gate:'G6'}),/drift/)
})
test('a reviewed amendment can recover pending sync without discarding unrelated edits',t=>{
 const {root,p,step,submit}=setup(t)
 p.config.password='do-not-export'
 assert.ok(!JSON.stringify(summary(step('start',p))).includes('do-not-export'))
 for(const worker of ['dev','qa-01','reviewer','integrator']){step('next',{worker});submit(worker)}
 writeFileSync(join(root,'external'),'keep me')
 const amendment={replacement:p,reviewer:'reviewer',impact:'retest',reason:'owner edit'}
 assert.throws(()=>step('amend',amendment),/synchronize/)
 const s=step('amend',{...amendment,invalidatePendingSync:true})
 assert.equal(s.pendingSync,null)
 assert.equal(s.tasks[0].evidence.length,0)
 assert.equal(readFileSync(join(root,'external'),'utf8'),'keep me')
})
test('lost QA can reconcile a serial candidate after a real edit',t=>{
 const {root,p,step,submit}=setup(t)
 step('start',p)
 step('next',{worker:'dev'})
 mkdirSync(join(root,'src'))
 writeFileSync(join(root,'src/loans.js'),'fix')
 submit('dev')
 const c=step('next',{worker:'qa-01'}).tasks[0].claim
 step('submit',{...c,claimId:c.id,taskId:'TASK-13',verified:true,checks:[],failure:{code:'E08',reason:'lost'}})
 step('cancel')
 assert.equal(step('submit',{taskId:'TASK-13',verified:true,reconcile:true}).status,'cancelled')
})
