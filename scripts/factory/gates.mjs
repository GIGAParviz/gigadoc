import {object,string,list,requireThat as check} from './resources.mjs';

export function stages(s,t){
  const q=s.config.quality;
  return ['G2','G3',...(q!=='flexible'||t.review?['G4']:[]),
    ...(q==='strict'||t.security||t.sensitive?['G5']:[]),'integration'];
}

export function readiness(s){
  const {approvals:a,capabilities:c,config:{quality:q,limits:l}}=s;
  const b=s.blockers=[];
  if(![a.design,a.plan,a.run].every(string)) b.push('Approval references required');
  if(!s.resources.slots||c.tools!==true) b.push('Check tools and capacity');
  if((q!=='flexible'||s.tasks.some(t=>t.qa||t.review||t.security||t.sensitive)) &&
     !(a.agents===true&&c.agents===true)) b.push('Independent agents unavailable or unauthorized');
  if((l.maxTokens!==null||l.maxCostUSD!==null)&&s.config.advisory!==true)
    b.push('Hard usage limits unsupported. Choose advisory limits or remove caps.');
  check(Array.isArray(s.scenarios),'Expected scenarios array');
  const ids=new Set();
  for(const x of s.scenarios){
    check(object(x)&&[x.author,x.id,x.check,x.fingerprint].every(string)&&!ids.has(x.id)&&
      list(x.requirements)&&['independent','protected','public'].includes(x.visibility)&&
      (x.required===undefined||typeof x.required==='boolean'),'Invalid scenario');
    ids.add(x.id);
    if(x.required!==false){
      if(x.visibility==='protected'&&c.isolation!==true) b.push('Protected inputs need isolation');
      if(!x.requirements.every(r=>s.tasks.some(t=>t.requirements.includes(r)&&t.checks.includes(x.check))))
        b.push('Missing check binding '+x.id);
    }
  }
  for(const t of s.tasks){
    if(q==='strict'||q==='balanced'&&t.behavior||t.qa)
      for(const r of t.requirements)
        if(!s.scenarios.some(x=>x.required!==false&&x.requirements.includes(r)&&t.checks.includes(x.check)&&
          (q==='strict'&&t.sensitive?x.visibility==='protected':x.visibility!=='public')))
          b.push('Missing independent coverage '+t.id+' '+r);
  }
  s.gates=Object.fromEntries(Array.from({length:8},(_,j)=>['G'+j,{status:'PENDING'}]));
  s.gates.G0.status=b.length?'BLOCKED':'PASS';
  if(s.kickoff&&!string(a.docs)){
    s.gates.G1.status='BLOCKED';
    b.push('Kickoff documents required');
  } else if(!b.length) s.gates.G1.status='PASS';
}

export function aggregate(s){
  for(const gate of ['G2','G3','G4','G5']){
    const tasks=s.tasks.filter(t=>stages(s,t).includes(gate));
    const results=tasks.map(t=>t.failure?.gate===gate?'FAIL':
      t.evidence.some(x=>x.attempt===t.attempt&&x.gate===gate&&!x.failure&&!x.stale)?'PASS':
      t.stage===gate&&t.claim?'RUNNING':'PENDING');
    s.gates[gate]=!tasks.length?{status:'NOT_APPLICABLE',reason:'Excluded by approved profile and risk'}:
      {status:['FAIL','RUNNING','PENDING','PASS'].find(v=>results.includes(v))};
  }
}

export function evidence(s,i,required,gate){
  check(i.verified===true&&string(i.fingerprint)&&string(i.worker),'Host verification required',5);
  const failure=i.failure;
  if(failure) check(object(failure)&&/^E0[1-9]$/.test(failure.code)&&string(failure.reason),'Classify failure');
  const ids=new Set();
  check(Array.isArray(i.checks),'Checks required');
  for(const c of i.checks){
    check(object(c)&&[c.id,c.artifact,c.procedure].every(string)&&!ids.has(c.id),'Missing or duplicate evidence',5);
    ids.add(c.id);
    check(Number.isInteger(c.exitCode)||c.manual===true&&c.exitCode==null,'Exit code or manual evidence required',5);
    const ok=c.outcome==='PASS'||c.outcome==='WARN'&&!required.includes(c.id)&&string(c.disposition);
    check(ok?(c.exitCode??0)===0&&!c.failed:failure&&['FAIL','BLOCKED'].includes(c.outcome),'Inconsistent result '+c.id,5);
    if(c.findings!==undefined){
      check(Array.isArray(c.findings),'Invalid findings');
      for(const f of c.findings){
        check(['critical','high','medium','low'].includes(f.severity),'Unknown severity');
        if(!failure) check(string(f.disposition)&&!['critical','high'].includes(f.severity)&&
          !(f.severity==='medium'&&(s.config.quality==='strict'||f.affectsRequired!==false)),'Blocking finding',5);
      }
    }
  }
  check(failure||required.every(id=>ids.has(id)),'Required evidence missing',5);
  return {gate,worker:i.worker,checks:i.checks,fingerprint:i.fingerprint,at:s.updatedAt,
    inputRevision:s.inputRevision,failure:failure||null};
}
