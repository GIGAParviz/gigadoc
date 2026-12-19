import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,rmSync,writeFileSync,readFileSync,readdirSync,mkdirSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {spawnSync} from 'node:child_process'
const cli=fileURLToPath(new URL('../../scripts/factory/cli.mjs',import.meta.url))
function setup(t){
 const root=mkdtempSync(join(tmpdir(),'factory آزمایش '))
 t.after(()=>rmSync(root,{recursive:true,force:true}))
 let seq=0
 function call(cmd,input={},code=0,...args){
  const p=spawnSync(process.execPath,[cli,cmd,'--root',root,'--input','-','--json',...args],{input:JSON.stringify(input),encoding:'utf8'})
  assert.equal(p.status,code,cmd+' '+p.stderr+' '+p.stdout.slice(0,400))
  return JSON.parse(p.stdout)
 }
 const plan=JSON.parse(readFileSync(new URL('../../examples/factory/workshop.json',import.meta.url)))
 const op=()=>({operationId:'request-'+(++seq)})
 return {root,call,plan,op}
}
test('preview and invalid paths leave no state',t=>{
 const {root,call,plan}=setup(t)
 assert.equal(call('preview',plan).schemaVersion,1)
 call('reportx',{},2)
 plan.tasks[0].paths=['../oops']
 call('preview',plan,2)
 assert.deepEqual(readdirSync(root),[])
})
test('claims, captured checks, history and final delivery',t=>{
 const {root,call,plan,op}=setup(t)
 const runId='RUN-0042'
 function mutate(command,data,code=0){
  return call(command,{...op(),...data},code,'--run',runId)
 }
 let s=mutate('start',{...plan,approvals:{design:'approved design',plan:'approved plan',run:'session approval',agents:true},capabilities:{tools:true,slots:1,agents:true}})
 const act=(cmd,data,code)=>mutate(cmd,{expectedRevision:s.revision,...data},code)
 assert.equal(call('status').revision,1)
 const check=id=>({id,procedure:'Inspect isolated fixture',artifact:'proof.txt',exitCode:0,outcome:'PASS'})
 const dir=join(root,'.gigadoc/factory/runtime/runs',runId,'evidence')
 mkdirSync(dir,{recursive:true})
 for(let i=0;i<7&&s.tasks[0].status!=='done';i++){
  s=act('next',{worker:'worker-'+i})
  const c=s.tasks[0].claim
  assert.ok(c)
  if(i===0){mkdirSync(join(root,'src'));writeFileSync(join(root,'src/loans.js'),'// simulated fix')}
  const data={taskId:'TASK-13',worker:c.worker,claimId:c.id,role:c.role,attempt:c.attempt,inputRevision:c.inputRevision,verified:true,checks:[check('AC-002')]}
  if(!i){act('submit',data,5);writeFileSync(join(dir,'proof.txt'),'observed open loan B')}
  s=act('submit',data)
  if(s.pendingSync)s=act('submit',{sync:true,taskId:'TASK-13',verified:true})
 }
 assert.equal(s.tasks[0].status,'done')
 for(const [gate,checks] of [['G6',['AC-002']],['G7',['docs','handoff','report']]]){
  s=act('submit',{gate,worker:'controller',verified:true,checks:checks.map(check)})
 }
 assert.equal(s.status,'completed')
 assert.equal(call('report').status,'completed')
 assert.ok(call('logs').events.length>=8)
})
