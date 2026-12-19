import {list,object,string,requireThat as check} from './resources.mjs';

export function prepare(s,tasks,previous){
  check(Array.isArray(tasks)&&tasks.length,'Tasks required');
  const ids=new Set();
  s.tasks=tasks.map(t=>{
    check(object(t)&&string(t.id)&&/^[A-Za-z0-9_-]+$/.test(t.id)&&!ids.has(t.id)&&string(t.title)
      &&list(t.paths)&&list(t.requirements)&&list(t.dependencies,true)&&list(t.checks)&&list(t.resources??[],true),'Invalid or duplicate task');
    ids.add(t.id);
    for(const k of ['security','sensitive','behavior','human','review','qa'])
      check(t[k]===undefined||typeof t[k]==='boolean','Invalid '+k);
    for(const path of t.paths)
      check(!/[\\:*?"<>|]/.test(path)&&path.replace(/\/$/,'').split('/').every(x=>x&&!/[. ]$/.test(x)&&x!=='.git'&&x!=='.gigadoc'),'Invalid scope');
    const old=previous?.tasks.find(o=>o.id===t.id);
    return {id:t.id,title:t.title,dependencies:t.dependencies,paths:t.paths,requirements:t.requirements,
      resources:t.resources??[],checks:t.checks,behavior:t.behavior!==false,security:!!t.security,
      sensitive:!!t.sensitive,human:!!t.human,review:!!t.review,qa:!!t.qa,
      attempt:old?.attempt??0,repairs:old?.repairs??0,developers:old?.developers??[],
      failure:old?.failure??null,reviewedFailure:!!old?.failure,hypothesis:old?.hypothesis??null,
      repair:!!old?.repair,integrationRepair:!!old?.integrationRepair,
      status:old?.failure?'blocked':'pending',claim:null,evidence:[],stage:'G2'};
  });
  const ready=new Set();
  while(ready.size<ids.size){
    const count=ready.size;
    for(const t of s.tasks) if(t.dependencies.every(d=>ready.has(d))) ready.add(t.id);
    check(count!==ready.size,'Missing or cyclic dependency');
  }
}
export const live=s=>s.tasks.filter(t=>t.claim||t.quarantine);
export const isolated=s=>s.capabilities.worktrees===true && s.approvals.worktrees===true;
const key=p=>p.toLowerCase().replace(/\/$/,'')+'/';
function conflict(a,b){
  return a.resources.some(x=>b.resources.includes(x)) ||
    a.paths.some(x=>b.paths.some(y=>key(x).startsWith(key(y))||key(y).startsWith(key(x))));
}
export function candidates(s){
  if(s.pendingSync||s.sharedRisk||s.stop||s.blockers.length||s.tasks.some(t=>t.quarantine)) return [];
  const busy=live(s);
  if(busy.length>=(s.resources.warning?1:s.resources.slots)) return [];
  const reserved=s.tasks.filter(t=>t.claim||t.quarantine||t.fingerprint);
  const priority=t=>s.tasks.filter(x=>x.dependencies.includes(t.id)).length;
  return s.tasks.filter(t=>!t.claim&&!t.quarantine&&!t.failure&&t.stage &&
    (!t.repair||t.repairs<s.resources.repairs)&&
    (!t.integrationRepair||s.resources.integrationUsed<s.resources.integrationRepairs)&&
    t.dependencies.every(d=>s.tasks.some(x=>x.id===d&&x.status==='done')) &&
    !reserved.some(x=>x!==t&&(!isolated(s)||conflict(x,t)||x.claim?.role==='integrator')) &&
    (t.stage!=='integration'||!busy.length))
    .sort((a,b)=>priority(b)-priority(a));
}
const roles={G2:'developer',G3:'qa',G4:'reviewer',G5:'security',integration:'integrator'};
export function assign(s,i){
  check(string(i.worker),'Worker required');
  check(!live(s).some(x=>x.claim?.worker===i.worker),'Worker already assigned',3);
  const t=candidates(s).find(x=>i.taskId===undefined||x.id===i.taskId);
  check(t,'Task unavailable',3);
  const role=roles[t.stage];
  const independent=s.config.quality!=='flexible'||t.qa;
  if(role==='developer'){
    if(s.config.autonomy==='supervised'&&!t.approved) check(i.approved===true,'Task approval required',4);
    if(independent) check(!s.scenarios.some(x=>x.author===i.worker&&t.checks.includes(x.check)),'Scenario author cannot implement',4);
    if(t.repair){
      if(t.integrationRepair){
        s.resources.integrationUsed++;
        t.integrationRepair=false;
      }
      t.repairs++;
      t.repair=false;
    }
    t.approved=true;
    t.attempt++;
    if(!t.developers.includes(i.worker)) t.developers.push(i.worker);
  } else if(role==='security'||role==='reviewer'||role==='qa'&&independent)
    check(!t.developers.includes(i.worker),'Independent worker required',4);
  t.claim={id:'C'+(++s.claimSequence),worker:i.worker,role,attempt:t.attempt,inputRevision:s.inputRevision,
    fingerprint:t.fingerprint??s.baseline,baseline:s.baseline,startedAt:s.updatedAt,
    deadline:s.updatedAt+s.resources.heartbeatMinutes*60000};
  t.status=role==='developer'?(t.repairs?'repairing':'running'):role==='qa'?'testing':role==='integrator'?'integrating':'reviewing';
}
