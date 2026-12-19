const sensitive=/-----BEGIN .*PRIVATE KEY|(?:password|secret|token|api[-_]?key|authorization)["']?\s*[:=]|\bbearer\s+|:\/\/[^/\s]+@|\b(?:gh[pousr]_|github_pat_|sk-|AKIA)/i
function clean(x){
 if(typeof x==='string')return sensitive.test(x)?'[redacted]':x.replace(/[\x00-\x1f]/g,' ').slice(0,2048)
 if(Array.isArray(x))return x.map(clean)
 if(x&&typeof x==='object')return Object.fromEntries(Object.entries(x).filter(([k])=>!['approvals','host','scenarios','secrets','private','grants','capabilities'].includes(k)).map(([k,v])=>[k,clean(v)]))
 return x
}
const select=(obj,keys)=>obj&&Object.fromEntries(keys.split(' ').filter(k=>Object.hasOwn(obj,k)).map(k=>[k,obj[k]]))
const problem=f=>select(f,'code reason gate shared dataRisk')
function evidence(e){
 if(!e)return e
 return {...select(e,'gate worker attempt at inputRevision claimId startedAt stale fingerprint'),
  failure:problem(e.failure),checks:e.checks?.map(c=>({...select(c,'id procedure artifact hash exitCode manual outcome disposition'),
   findings:c.findings?.map(f=>select(f,'severity disposition affectsRequired'))}))}
}
function publicTask(t){
 return {...select(t,'id title status stage paths resources requirements dependencies checks repairs attempt behavior security sensitive human'),
  claim:select(t.claim,'id role worker attempt inputRevision startedAt deadline fingerprint baseline'),
  quarantine:select(t.quarantine,'id role worker attempt'),failure:problem(t.failure),evidence:t.evidence.map(evidence)}
}
export function summary(s){
 const {schemaVersion,runId,revision,status,project,config,tasks,gates,nextAction,resources,updatedAt,contextPercent}=s
 const elapsedMs=(resources?.activeMs||0)+(['running','integrating','verifying','pausing','cancelling'].includes(status)?Math.max(0,Date.now()-updatedAt):0)
 const safeConfig={...select(config,'quality resources autonomy advisory'),limits:select(config?.limits,'slots minutes repairs integrationRepairs maxTokens maxCostUSD heartbeatMinutes')}
 const safeGates=Object.fromEntries(Object.entries(gates).map(([k,g])=>[k,{...select(g,'status reason'),evidence:evidence(g.evidence)}]))
 return clean({schemaVersion,runId,revision,status,project,config:safeConfig,tasks:tasks.map(publicTask),gates:safeGates,nextAction,resources,updatedAt,contextPercent,elapsedMs,
  pendingSync:s.pendingSync,blockers:s.blockers,warnings:s.warnings,inputRevision:s.inputRevision,
  usage:{tokens:resources?.tokens??null,costUSD:resources?.costUSD??null,kind:resources?.basis??'unavailable'}})
}
export function history(events){
 return clean(events.map(({revision,timestamp,command,reason,status,taskId,actor})=>({revision,timestamp,command,reason,status,taskId,actor})))
}
const escape=s=>String(s??'—').replace(/[<>\[\]_*#|`~\\]/g,'\\$&')
export function markdown(s){
 return ['# '+escape(s.project)+' · '+escape(s.runId), '',
 'Revision '+s.revision+' · '+escape(s.status),'', '## Tasks','',
 ...s.tasks.map(t=>'- '+escape(t.id)+' · '+escape(t.title)+' · '+escape(t.status)+' · '+t.requirements.map(escape).join(', ')),
 '', '## Gates','',...Object.entries(s.gates).map(([k,g])=>'- '+k+' · '+escape(g.status)+' '+escape(g.reason||'')),
 '', '## Resources','',Math.round(s.elapsedMs/1000)+' s · '+(s.usage.tokens??'unknown')+' tokens · '+s.usage.kind+' · USD '+(s.usage.costUSD??'unknown'),
 '', '## Next action','',escape(s.nextAction),''].join('\n')
}
