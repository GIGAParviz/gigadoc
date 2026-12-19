import {createHash,randomUUID} from 'node:crypto'
import {spawnSync} from 'node:child_process'
import {existsSync,readFileSync,lstatSync,readdirSync,mkdirSync,renameSync,writeFileSync,realpathSync,openSync,closeSync,readSync} from 'node:fs'
import {join,isAbsolute,dirname} from 'node:path'
import {runtime,transact} from './store.mjs'
import {transition} from './controller.mjs'

export function demand(ok,message,exitCode=2){
 if(!ok) throw Object.assign(new Error(message),{exitCode})
}
export function safe(root,rel){
 demand(typeof rel==='string'&&rel.length>0&&!/[\\:\0-\x1f]/.test(rel)&&!isAbsolute(rel),'Expected a relative path using /')
 let cur=root
 for(const p of rel.replace(/\/$/,'').split('/')){
  demand(p&&p!=='.'&&!/[ .]$/.test(p)&&!/^\.git$/i.test(p)&&!/^(con|prn|aux|nul|lpt\d|com\d)(\.|$)/i.test(p),'Unsafe path segment')
  cur=join(cur,p)
  const st=lstatSync(cur,{throwIfNoEntry:false})
  demand(!st?.isSymbolicLink(),'Linked paths require host review',4)
 }
 return cur
}
const digest=x=>createHash('sha256').update(x).digest('hex')
function hashFile(path){
 const h=createHash('sha256'),buf=Buffer.alloc(65536),fd=openSync(path,'r')
 try{for(let n;(n=readSync(fd,buf,0,buf.length,null));)h.update(buf.subarray(0,n))}
 finally{closeSync(fd)}
 return h.digest('hex')
}
function git(root,...args){
 const env=Object.fromEntries(Object.entries(process.env).filter(([k])=>!/^GIT_/i.test(k)))
 return spawnSync('git',['-C',root,...args],{env,encoding:'utf8',maxBuffer:64*1024*1024,windowsHide:true})
}
const ignored=p=>/^(?:\.agent\/(?:TASKS|STATE|HANDOFF|COMPACTION|MEMORY)\.md$|\.gigadoc\/factory\/runtime(?:\/|$)|docs\/gigadoc\/reports(?:\/|$))/.test(p)
export function manifest(root){
 const files=Object.create(null)
 const add=p=>{
  if(ignored(p))return
  const f=join(root,p),st=lstatSync(f,{throwIfNoEntry:false})
  if(!st)return
  demand(!st.isSymbolicLink()&&st.isFile(),'Unsupported project input '+p,4)
  files[p]=hashFile(f)+':'+(st.mode&0o111)
 }
 const walk=(dir='')=>{
  for(const e of readdirSync(join(root,dir),{withFileTypes:true})){
   const p=dir+e.name
   if(ignored(p)||['.git','node_modules'].includes(e.name))continue
   if(e.isDirectory())walk(p+'/')
   else add(p)
  }
 }
 let head='no-git'
 if(existsSync(join(root,'.git'))){
  const r=git(root,'ls-files','--cached','--others','--exclude-standard','-z')
  demand(r.status===0,'Cannot inspect Git project',4)
  for(const p of r.stdout.split('\0').filter(Boolean).sort()){safe(root,p);add(p)}
  head=git(root,'rev-parse','--verify','HEAD').stdout?.trim()||'unborn'
 }else walk()
 for(const p of ['.gigadoc/factory/config.json','.gigadoc/factory/scenarios/manifest.json']){
  if(existsSync(safe(root,p)))add(p)
 }
 return {head,files,hash:digest(JSON.stringify([head,Object.entries(files).sort(([a],[b])=>a<b?-1:a>b?1:0)]))}
}
export function loadConfig(root){
 const p=safe(root,'.gigadoc/factory/config.json')
 if(!existsSync(p))return {}
 const c=JSON.parse(readFileSync(p,'utf8'))
 demand(c.schemaVersion===1,'Unsupported config schema')
 return Object.fromEntries(['quality','resources','autonomy','limits'].filter(k=>Object.hasOwn(c,k)).map(k=>[k,c[k]]))
}
function plan(root,input,m){
 const local=loadConfig(root)
 const config={...local,...input.config,limits:{...local.limits,...input.config?.limits}}
 demand(Array.isArray(input.tasks),'Expected tasks')
 for(const t of input.tasks){
  demand(Array.isArray(t.paths),'Expected paths')
  for(const p of t.paths){
   safe(root,p)
   demand(!/^\.gigadoc(?:\/|$)/i.test(p)&&!ignored(p),'Reserved control path')
  }
 }
 const approvals={...input.approvals}
 for(const scenario of input.scenarios??[]){
  if(scenario.file){
   demand(scenario.visibility!=='protected'&&scenario.file.startsWith('.gigadoc/factory/scenarios/'),'Unexpected scenario location')
   demand(hashFile(safe(root,scenario.file))===scenario.fingerprint,'Frozen scenario mismatch',5)
  }
 }
 if(input.kickoff){
  const core=['README.md','docs/PROJECT.md','docs/REQUIREMENTS.md','docs/ARCHITECTURE.md','docs/TESTING.md']
  if(core.some(p=>!m.files[p]||!readFileSync(safe(root,p),'utf8').trim()))delete approvals.docs
 }
 if(input.capabilities?.worktrees)demand(existsSync(join(root,'.git')),'Linked worktrees require a Git root',4)
 return {...input,config,approvals,baseline:m.hash}
}
export function preview(root,input){
 const p=plan(root,input,manifest(root))
 return transition(null,'preview',p)
}
function verifyEvidence(dir,checks=[]){
 demand(Array.isArray(checks),'Expected check list')
 return checks.map(c=>{
  const path=safe(dir,c.artifact)
  const st=lstatSync(path,{throwIfNoEntry:false})
  demand(st?.isFile()&&st.size>0&&st.nlink===1,'Missing evidence for '+c.id,5)
  const hash=hashFile(path)
  demand(!c.hash||c.hash===hash,'Evidence changed for '+c.id,5)
  return {...c,hash}
 })
}
function validateProjection(root,t){
 const p=safe(root,'.agent/TASKS.md')
 if(!existsSync(p))return
 const section=readFileSync(p,'utf8').split(/^## Task /m).find(x=>x.split(/\r?\n/)[0]===t.id)
 demand(section&&/^- Status: done\s*$/m.test(section)&&/^- Evidence: (?!pending\s*$)\S/m.test(section),'Update and verify registry evidence and status for '+t.id,4)
}
function checkScope(m,prior,tasks){
 const changed=[...new Set([...Object.keys(prior.files),...Object.keys(m.files)])].filter(k=>m.files[k]!==prior.files[k])
 const allowed=tasks.flatMap(t=>t.paths.map(p=>p.replace(/\/$/,'')))
 const bad=changed.filter(p=>!allowed.some(a=>p===a||p.startsWith(a+'/')))
 demand(!bad.length,'Unapproved project change: '+bad.slice(0,3).join(', '),4)
}
function snapshotInputs(root,dir,task,manifest,claim){
 const selected=Object.entries(manifest.files).filter(([name])=>task.paths.some(p=>name===p||name.startsWith(p.replace(/\/$/,'')+'/')))
 const index={}
 for(const [name,version] of selected){
  const hash=version.split(':')[0]
  const source=safe(root,name)
  const dest=safe(dir,'backups/'+hash)
  if(!existsSync(dest)){
   mkdirSync(dirname(dest),{recursive:true,mode:0o700})
   const data=readFileSync(source)
   demand(digest(data)===hash,'Input changed while preparing claim',3)
   writeFileSync(dest,data,{flag:'wx',mode:0o600})
  }
  demand(hashFile(dest)===hash,'Invalid recovery copy',6)
  Object.defineProperty(index,name,{value:version,enumerable:true})
 }
 atomic(safe(dir,'backups/'+claim.id+'.json'),index)
}
function context(root,dir,s,t,m){
 const c=t.claim
 const profile=s.config.resources
 const ctx={taskId:t.id,claimId:c.id,role:c.role,objective:t.title,requirements:t.requirements,
  dependencies:t.dependencies,checks:t.checks,paths:t.paths,writablePaths:['developer','integrator'].includes(c.role)?t.paths:[],
  inputRevision:c.inputRevision,baseline:c.fingerprint,resources:profile,plan:s.plan,
  references:['AGENTS.md','docs/REQUIREMENTS.md','docs/ARCHITECTURE.md','docs/TESTING.md'].filter(p=>m.files[p]),
  priorFailures:t.evidence.filter(e=>e.failure).map(e=>({gate:e.gate,attempt:e.attempt,code:e.failure.code})),
  hypothesis:t.hypothesis}
 if(c.role==='developer'&&m.head==='no-git')snapshotInputs(root,dir,t,m,c)
 atomic(safe(dir,'context/'+c.id+'.json'),ctx)
}
export function act(root,runId,command,input){
 demand(typeof input.operationId==='string'&&input.operationId.length,'Supply operationId')
 if(['submit','next','amend'].includes(command))demand(Number.isSafeInteger(input.expectedRevision),'Supply expectedRevision')
 const op={command,operationId:input.operationId,input,expectedRevision:input.expectedRevision}
 return transact(root,runId,op,current=>{
  const dir=join(runtime(root),'runs',runId)
  const data={...input}
  delete data.operationId
  delete data.expectedRevision
  const starting=command==='start'
  const change=command==='amend'&&data.replacement
  if(!starting){
   demand(current&&current.host?.root===root,'Run belongs to a different checkout or is unavailable',3)
  }
  const now=Date.now()
  if(current?.tasks.some(t=>t.claim&&t.claim.deadline<=now)){
   return transition(current,command,data,now)
  }
  const interrupted=['pause','cancel'].includes(command)||command==='submit'&&(data.heartbeat===true||data.failure?.code==='E08')
  const m=interrupted?current.host.manifest:manifest(root)
  if(starting)Object.assign(data,plan(root,data,m))
  if(change)data.replacement=plan(root,data.replacement,m)
  const host=starting?{root,proofs:{},frozen:{}}:structuredClone(current.host)
  if(starting||change){
   const p=starting?data:data.replacement
   host.proofs={}
   host.frozen=Object.fromEntries((p.scenarios??[]).map(s=>[s.id,digest(JSON.stringify(s))]))
   host.planHash=digest(JSON.stringify([p.plan,p.requirements,p.tasks]))
   host.initial=m.hash
  }else if(!interrupted){
   const prior=host.manifest
   for(const scenario of current.scenarios){
    demand(digest(JSON.stringify(scenario))===host.frozen[scenario.id],'Frozen scenario drift',5)
    if(scenario.file)demand(hashFile(safe(root,scenario.file))===scenario.fingerprint,'Frozen scenario mismatch',5)
   }
   const task=current.tasks.find(t=>t.id===data.taskId)
   if(m.hash!==prior.hash){
    demand(command==='submit'&&task?.claim&&['developer','integrator'].includes(task.claim.role),'Checkout drift. Review and amend before continuing.',3)
    checkScope(m,prior,[task])
   }
   if(command==='submit'||command==='resume')data.fingerprint=m.hash
   if(data.sync&&task)validateProjection(root,task)
   if(command==='resume'||command==='submit'&&(data.gate||data.sync)){
    for(const [artifact,hash] of Object.entries(host.proofs))verifyEvidence(safe(dir,'evidence'),[{artifact,hash,id:artifact}])
   }
  }
  if(command==='submit'&&data.checks){
   data.checks=verifyEvidence(safe(dir,'evidence'),data.checks)
   for(const c of data.checks){
    demand(!Object.hasOwn(host.proofs,c.artifact)||host.proofs[c.artifact]===c.hash,'Use a new evidence path for each changed result',5)
    Object.defineProperty(host.proofs,c.artifact,{value:c.hash,enumerable:true,configurable:true})
   }
  }
  const isolated=current?.approvals.worktrees===true&&current?.capabilities.worktrees===true
  const t=current?.tasks.find(x=>x.id===data.taskId)
  const space=t&&Object.hasOwn(host.spaces,t.id)?host.spaces[t.id]:null
  if(isolated&&command==='submit'&&t?.claim&&!data.gate&&!interrupted){
   demand(space,'Missing task workspace',4)
   const candidate=manifest(space.path)
   checkScope(candidate,space.before,[t])
   if(t.claim.role==='integrator'){
    demand(candidate.hash===space.checked,'Worktree changed since review',5)
    for(const path of new Set([m,host.manifest,candidate,space.before].flatMap(x=>Object.keys(x.files)))){
     const expected=candidate.files[path]!==space.before.files[path]?candidate.files[path]:host.manifest.files[path]
     demand(m.files[path]===expected,'Merge the reviewed change before integrating '+path,5)
    }
   }else{
    demand(m.hash===host.manifest.hash,'Worker must edit its assigned worktree',4)
    data.fingerprint=candidate.hash
    if(t.claim.role==='developer')space.checked=candidate.hash
   }
  }
  const next=transition(current,command,data,now)
  if(starting||change)host.spaces={}
  if(isolated&&command==='next'){
   const assigned=next.tasks.find(x=>x.claim&&x.claim.id!==current.tasks.find(y=>y.id===x.id)?.claim?.id)
   if(assigned?.claim.role==='developer'&&!Object.hasOwn(host.spaces,assigned.id)){
    demand(typeof data.workspace==='string'&&isAbsolute(data.workspace),'Supply absolute linked workspace',4)
    const path=realpathSync(data.workspace)
    demand(path!==root&&existsSync(join(path,'.git'))&&runtime(path)===runtime(root),'Expected distinct linked worktree',4)
    demand(!Object.values(host.spaces).some(s=>s.path===path),'Worktree already assigned',3)
    const before=manifest(path)
    demand(before.hash===m.hash,'Worktree must match the integration baseline',3)
    Object.defineProperty(host.spaces,assigned.id,{value:{path,before},enumerable:true,configurable:true})
   }
  }
  if(isolated&&command==='submit'&&data.sync)delete host.spaces[data.taskId]
  if(command==='next'){
   for(const task of next.tasks)if(task.claim&&task.claim.id!==current.tasks.find(t=>t.id===task.id)?.claim?.id)
    context(root,dir,next,task,m)
  }
  host.manifest=m
  return {...next,host}
 })
}
export function atomic(file,data){
 mkdirSync(dirname(file),{recursive:true,mode:0o700})
 const tmp=file+'.'+randomUUID()
 writeFileSync(tmp,JSON.stringify(data),{flag:'wx',mode:0o600})
 renameSync(tmp,file)
}
