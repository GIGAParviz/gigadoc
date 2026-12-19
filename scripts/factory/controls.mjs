import {join} from 'node:path'
import {existsSync,readFileSync} from 'node:fs'
import {randomUUID} from 'node:crypto'
import {runtime,read,events,lock} from './store.mjs'
import {atomic,demand,safe} from './host.mjs'
import {summary,history} from './reporter.mjs'
import {serve} from './dashboard.mjs'

// Match store.transact's exclusive writer lock and stale-lock recovery policy.
function channel(root,id){
 const base=runtime(root)
 const dir=safe(base,'runs/'+id)
 const locked=action=>lock(base,action)
 const load=name=>{
  const f=safe(dir,name+'.json')
  return existsSync(f)?JSON.parse(readFileSync(f,'utf8')):null
 }
 const isConnected=()=>{const time=Date.now()-(load('heartbeat')?.time||0);return time>=0&&time<30000}
 const receipt=key=>/^[a-f0-9-]{36}$/.test(key)?load('ack-'+key):null
 const current=()=>{
  const req=load('control')
  if(!req)return null
  const ack=receipt(req.id)??load('ack')
  return ack?.id===req.id?{...req,status:ack.status}:req
 }
 return {locked,isConnected,current,dir,receipt}
}
// Only the attached host can acknowledge a request. Polling grants no execution rights.
export function poll(root,state,input){
 const {current,dir,locked}=channel(root,state.runId)
 return locked(()=>{
 const request=current()
 if(input.id){
  demand(request?.status==='pending'&&input.id===request.id,'No such pending request',3)
  demand(['accepted','rejected'].includes(input.status),'Expected accepted or rejected')
  if(input.status==='accepted'){
   demand(read(root,state.runId).revision>request.expectedRevision&&events(root,state.runId).some(e=>
    e.revision===request.expectedRevision+1&&e.command===request.command&&(e.taskId??null)===(request.taskId??null)),
    'Requested transition has not been recorded',3)
  }
  atomic(safe(dir,'ack-'+request.id+'.json'),{id:request.id,status:input.status})
 }
 atomic(safe(dir,'heartbeat.json'),{time:Date.now()})
 return current()
 })
}
export async function viewer(root,id){
 const {current,isConnected,dir,locked,receipt}=channel(root,id)
 return serve({receipt,snapshot(){
  const state=summary(read(root,id))
  return {state,project:state.project,events:history(events(root,id).slice(-100)),control:current(),connected:isConnected()}
 },request(req){
  return locked(()=>{
   const state=read(root,id)
   demand(isConnected()&&req.runId===id&&state.revision===req.expectedRevision,'Controller disconnected or stale',3)
   demand(req.command!=='retry'||state.tasks.some(t=>t.id===req.taskId),'Unknown task',3)
   demand(current()?.status!=='pending','Request pending',3)
   const key=randomUUID()
   atomic(safe(dir,'control.json'),{...req,status:'pending',id:key})
   return {queued:true,id:key}
  })
 }})
}
