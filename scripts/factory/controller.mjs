import {object,string,configure,tick,requireThat as check} from './resources.mjs';
import {prepare,assign,live,candidates,isolated} from './scheduler.mjs';
import {aggregate,evidence,readiness,stages} from './gates.mjs';

function initialize(i,now,old){
  check(i.schemaVersion===1&&[i.project,i.plan,i.requirements,i.baseline].every(string)&&
    object(i.config??{})&&object(i.approvals??{})&&object(i.capabilities??{}),'Expected v1 project, plan, requirements and baseline');
  const s={schemaVersion:1,project:i.project,plan:i.plan,requirements:i.requirements,baseline:i.baseline,
    inputRevision:(old?.inputRevision??0)+1,claimSequence:old?.claimSequence??0,updatedAt:now,
    config:i.config??{},approvals:i.approvals??{},capabilities:i.capabilities??{},kickoff:!!i.kickoff,
    scenarios:i.scenarios??[],warnings:[],history:old?.history??[],pendingSync:null};
  configure(s,old?.resources);
  prepare(s,i.tasks,old);
  readiness(s);
  return s;
}

function finish(s){
  aggregate(s);
  const busy=live(s);
  const available=candidates(s);
  if(s.stop){
    const cancel=s.stop==='cancel';
    s.status=busy.length?(cancel?'cancelling':'pausing'):(cancel?'cancelled':'paused');
    s.nextAction=busy.length?'Drain or reconcile workers':cancel?'Retain evidence':'Verify checkout and resume';
  } else if(s.blockers.length||s.sharedRisk){
    s.status='blocked';
    s.nextAction=s.blockers[0]??'Resolve shared risk and amend';
  } else if(s.pendingSync){
    s.status='integrating';
    s.nextAction='Verify registry sync '+s.pendingSync.taskId;
  } else if(s.tasks.every(t=>t.status==='done')){
    s.status=s.gates.G7.status==='PASS'?'completed':'verifying';
    s.nextAction=s.status==='completed'?'Local verification complete':
      s.gates.G6.status==='PASS'?'Submit G7':'Submit G6';
  } else if(!available.length&&!busy.some(t=>t.claim)){
    s.status='blocked';
    s.nextAction='Investigate failure or reconcile worker';
  } else {
    s.status=busy.some(t=>t.claim?.role==='integrator')?'integrating':'running';
    s.nextAction=available.length?'Claim '+available[0].id+' '+available[0].stage:'Collect worker evidence';
  }
  return s;
}

function fail(s,t,f,gate){
  t.failure={...f,gate};
  t.status='blocked';
  // A clean failure has no candidate edits to reserve. Quarantines still win.
  if(t.fingerprint===s.baseline) t.fingerprint=null;
  if(f.code==='E08') t.quarantine=t.claim;
  if(f.code==='E09'&&s.stop!=='cancel') s.stop='pause';
  if(f.shared||f.dataRisk) s.sharedRisk=true;
}

function finalGate(s,i){
  check(s.status==='verifying'&&i.fingerprint===s.baseline,'Final checkout unavailable',3);
  const gate=s.gates.G6.status==='PASS'?'G7':'G6';
  check(i.gate===gate,'Unexpected gate',3);
  const required=gate==='G6'?s.tasks.flatMap(t=>t.checks):['docs','handoff','report'];
  if(gate==='G7'&&s.tasks.some(t=>t.human)) required.push('human');
  const proof=evidence(s,i,required,gate);
  s.gates[gate]={status:i.failure?'FAIL':'PASS',evidence:proof};
  if(i.failure){
    const t=s.tasks.find(x=>x.id===i.taskId);
    check(t,'Identify affected task');
    fail(s,t,i.failure,gate);
    const affected=new Set([t.id]);
    for(let j=0;j<s.tasks.length;j++)
      for(const x of s.tasks) if(x.dependencies.some(d=>affected.has(d))) affected.add(x.id);
    for(const x of s.tasks) if(affected.has(x.id)){
      for(const e of x.evidence) e.stale=true;
      if(x!==t){ x.stage='G2'; x.status='pending'; }
    }
    s.gates.G6.status=gate==='G6'?'FAIL':'STALE';
  }
}

function submit(s,i,t){
  if(i.gate==='G6'||i.gate==='G7') return finalGate(s,i);
  check(t,'Unknown task');
  if(i.reconcile){
    const target=isolated(s)?s.baseline:t.quarantine?.fingerprint;
    check(t.quarantine&&i.verified===true&&i.fingerprint===target,'Confirm exit and reconcile baseline',4);
    t.quarantine=null;
    return;
  }
  if(i.sync){
    check(s.pendingSync?.taskId===t.id&&i.verified===true&&i.fingerprint===s.baseline,'Invalid sync',3);
    t.status='done';
    t.stage=null;
    t.fingerprint=null;
    s.pendingSync=null;
    return;
  }
  const c=t.claim;
  check(c&&c.id===i.claimId&&['role','worker','attempt','inputRevision'].every(k=>c[k]===i[k]),'Stale claim',3);
  const gate=t.stage;
  if(i.heartbeat===true){
    check(i.verified===true,'Confirm worker contact',4);
    c.deadline=s.updatedAt+s.resources.heartbeatMinutes*60000;
    return;
  }
  if(gate!=='G2'&&!(gate==='integration'&&isolated(s)))
    check(i.fingerprint===c.fingerprint,'Stale evidence',5);
  const proof=evidence(s,i,t.checks,gate);
  t.evidence.push({...proof,attempt:t.attempt,claimId:c.id,startedAt:c.startedAt});
  if(i.failure?.code!=='E08') t.fingerprint=i.fingerprint;
  if(i.failure){
    fail(s,t,i.failure,gate);
    if(i.failure.code==='E08') s.usageUncertain=true;
  }
  else if(gate==='integration'){
    s.baseline=i.fingerprint;
    s.pendingSync={taskId:t.id,fingerprint:s.baseline};
    t.status='accepted';
  } else {
    const steps=stages(s,t);
    t.stage=steps[steps.indexOf(gate)+1];
    t.status=t.stage==='integration'?'accepted':'ready';
  }
  t.claim=null;
}

function retry(s,i,t){
  check(t?.failure&&!t.quarantine&&!s.sharedRisk&&!s.stop,'Resolve blocker first',4);
  const {code,gate}=t.failure;
  check(['E01','E02','E08','E09'].includes(code)||(['E04','E05'].includes(code)&&string(i.authorization))||
    (t.reviewedFailure&&['E03','E06','E07'].includes(code)),
    'Reviewed amendment required',4);
  check(string(i.hypothesis)&&i.hypothesis!==t.hypothesis,'New hypothesis required',4);
  check(t.repairs<s.resources.repairs&&(t.repairs<2||string(i.architectureReview)),'Repair limit or review required',4);
  t.integrationRepair=['integration','G6','G7'].includes(gate);
  if(t.integrationRepair){
    check(s.resources.integrationUsed<s.resources.integrationRepairs,'Integration repair limit',4);
  }
  t.reviewedFailure=false;
  t.hypothesis=i.hypothesis;
  t.stage='G2';
  t.repair=true;
  t.status='ready';
  t.failure=null;
  for(const e of t.evidence) e.stale=true;
}

export function transition(current,command,input={},now=Date.now()){
  check(object(input)&&Number.isSafeInteger(now),'Invalid input');
  const i=structuredClone(input);
  if(command==='start'||command==='preview'){
    check(!current,'Run exists',3);
    return finish(initialize(i,now));
  }
  check(current?.schemaVersion===1,'Missing or incompatible run',6);
  const s=structuredClone(current);
  check(!['completed','cancelled','failed'].includes(s.status),'Terminal run',3);
  const t=s.tasks.find(x=>x.id===i.taskId);
  check(['next','submit','pause','cancel','resume','retry','amend'].includes(command),'Unknown command');
  if(command==='resume'){
    check(['paused','blocked'].includes(s.status)&&!live(s).length,'Cannot resume',3);
    const candidate=isolated(s)?null:s.tasks.find(x=>x.fingerprint);
    check(i.verified===true&&i.fingerprint===(candidate?.fingerprint??s.baseline),'Revalidate checkout and grants',4);
    s.stop=null;
  }
  const prior=s.stop;
  tick(s,i,now);
  if(command==='cancel'||prior==='cancel') s.stop='cancel';
  else if(command==='pause') s.stop='pause';
  // Persist revocation even when the operation that detects expiry is a late result.
  // Its payload cannot count as evidence. The host must refresh and reconcile.
  const expired=live(s).filter(x=>x.claim&&now>=x.claim.deadline);
  if(expired.length){
    for(const x of expired){
      fail(s,x,{code:'E08',reason:'Heartbeat expired'},x.stage);
      x.claim=null;
    }
    s.usageUncertain=true;
    s.warnings.push('Expired claims revoked. No result applied. Reconcile workers and usage.');
    return finish(s);
  }
  check(!s.stop||['pause','cancel','resume','amend'].includes(command)||command==='submit'&&(t?.claim||t?.quarantine||i.sync)||!prior,
    'Run stopping',3);
  if(command==='submit') submit(s,i,t);
  else if(command==='amend'){
    check(!live(s).length&&(!s.pendingSync||i.invalidatePendingSync===true)&&s.stop!=='cancel','Drain and synchronize first or explicitly invalidate pending sync',3);
    check([i.reason,i.impact,i.reviewer].every(string)&&i.replacement?.project===s.project&&
      !s.tasks.some(x=>x.developers.includes(i.reviewer)),'Independent impact review required',4);
    const fresh=initialize(i.replacement,now,s);
    check(s.tasks.every(x=>fresh.tasks.some(y=>y.id===x.id)),'Preserve task IDs');
    fresh.history.push({reason:i.reason,impact:i.impact,reviewer:i.reviewer,inputRevision:s.inputRevision});
    fresh.stop=s.stop;
    if(s.runId) fresh.runId=s.runId;
    return finish(fresh);
  } else if(['next','retry'].includes(command)){
    check(!prior,'Run stopping',3);
    if(!s.stop){
      if(command==='next') assign(s,i);
      else retry(s,i,t);
    }
  }
  return finish(s);
}
