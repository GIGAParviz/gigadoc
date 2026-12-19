import test from 'node:test';
import assert from 'node:assert/strict';
import {transition} from '../../scripts/factory/controller.mjs';

const plan = {
  schemaVersion:1, project:'Workshop', plan:'p1', requirements:'r1', baseline:'base',
  approvals:{design:'D',plan:'P',run:'R',agents:true}, capabilities:{tools:true,slots:5,agents:true},
  tasks:[{id:'A',title:'Fix',paths:['src'],requirements:['R'],dependencies:[],checks:['test']}],
  scenarios:[{id:'AC',requirements:['R'],author:'qa',visibility:'independent',check:'test',fingerprint:'f'}]
};
const start = (options={}) => transition(null,'start',{...plan,...options},0);
const move = (state,cmd,input={},now=1) => transition(state,cmd,input,now);
const next = (state,worker='dev',options={}) => move(state,'next',{worker,...options});
const checks = (...ids) => ids.map(id=>({id,procedure:'run',artifact:'proof',exitCode:0,outcome:'PASS'}));
function result(state,overrides={}) {
  const {claim} = state.tasks[0];
  return {...claim,taskId:'A',claimId:claim.id,verified:true,checks:checks('test'),...overrides};
}
function pass(state,worker,extra={}) {
  state=next(state,worker);
  return move(state,'submit',result(state,extra));
}
const second = {...plan.tasks[0],id:'B',paths:['lib'],dependencies:['A']};

test('all profiles preserve independent checks and deny unavailable capacity',()=>{
  for(const quality of ['flexible','balanced','strict'])
    for(const resources of ['economy','balanced','performance'])
      for(const autonomy of ['supervised','autonomous','full-auto']){
        const config={quality,resources,autonomy};
        const state=start({config});
        assert.equal(state.resources.slots,{economy:1,balanced:3,performance:5}[resources]);
        assert.equal(start({config,capabilities:{tools:false,slots:1}}).status,'blocked');
        if(autonomy==='supervised') assert.throws(()=>next(state));
        if(quality!=='flexible') assert.equal(start({config,approvals:{...plan.approvals,agents:false}}).status,'blocked');
        assert.equal(next(state,'dev',{approved:true}).tasks[0].claim.role,'developer');
      }
});
test('readiness covers dependencies, scenario coverage and kickoff',()=>{
  assert.throws(()=>start({tasks:[{...plan.tasks[0],dependencies:['B']},second]}));
  assert.throws(()=>start({tasks:[second]}));
  assert.equal(start({scenarios:[]}).status,'blocked');
  assert.equal(start({kickoff:true}).status,'blocked');
  assert.throws(()=>start({tasks:[{...second,paths:['../escape'],dependencies:[]}]}));
});
test('distinct identities, current evidence, exact sync and final checks',()=>{
  let s=start({tasks:[plan.tasks[0],second]});
  assert.throws(()=>next(s,'qa'));
  const running=next(s);
  for(const invalid of [{verified:false},{checks:[]},{checks:[{...checks('test')[0],exitCode:1}]},{claimId:'bad'}])
    assert.throws(()=>move(running,'submit',result(running,invalid)));
  s=pass(s,'dev',{fingerprint:'new'});
  assert.throws(()=>next(s,'dev'));
  assert.throws(()=>pass(s,'qa',{fingerprint:'stale'}));
  s=pass(pass(pass(s,'qa'),'review'),'lead');
  assert.equal(s.tasks[0].status,'accepted');
  assert.throws(()=>next(s,'dev',{taskId:'B'}));
  s=move(s,'submit',{taskId:'A',sync:true,verified:true,fingerprint:'new'});
  assert.equal(next(s,'dev',{taskId:'B'}).tasks[1].claim.fingerprint,'new');
  s=pass(pass(pass(pass(start(),'dev'),'qa'),'review'),'lead');
  s=move(s,'submit',{taskId:'A',sync:true,verified:true,fingerprint:'base'});
  const final={worker:'lead',verified:true,fingerprint:'base'};
  assert.throws(()=>move(s,'submit',{...final,gate:'G7',checks:checks('docs','handoff','report')}));
  s=move(s,'submit',{...final,gate:'G6',checks:checks('test')});
  assert.equal(move(s,'submit',{...final,gate:'G7',checks:checks('docs','handoff','report')}).status,'completed');
});
test('lost worker holds cancellation, late evidence rejected',()=>{
  const s=next(start());
  const lost=move(s,'submit',result(s,{failure:{code:'E08',reason:'lost'},checks:[]}));
  assert.throws(()=>move(lost,'submit',result(s)));
  const stopping=move(lost,'cancel');
  assert.notEqual(stopping.status,'cancelled');
  assert.equal(move(stopping,'submit',{taskId:'A',reconcile:true,verified:true,fingerprint:'base'}).status,'cancelled');
});
test('budgets survive retry and pause',()=>{
  const s=next(start({config:{limits:{repairs:1}}}));
  const fail=s=>move(s,'submit',result(s,{failure:{code:'E02',reason:'bad'},checks:[{...checks('test')[0],outcome:'FAIL',exitCode:1}]}));
  const retry=s=>move(s,'retry',{taskId:'A',hypothesis:'race'});
  const repair=next(retry(fail(s)));
  assert.equal(repair.tasks[0].repairs,1);
  assert.throws(()=>move(repair,'submit',result(s)));
  assert.throws(()=>retry(fail(repair)));
  const paused=move(start(),'pause',{},1000);
  const resumed=move(paused,'resume',{verified:true,fingerprint:'base'},20000);
  assert.equal(resumed.resources.activeMs,1000);
  assert.equal(move(resumed,'next',{worker:'dev'},8000000).status,'paused');
  assert.equal(start({config:{limits:{maxTokens:10}}}).status,'blocked');
});

test('silent disconnect persists quarantine on pause and rejects stale results',()=>{
  const run=next(start({config:{limits:{heartbeatMinutes:1}}}));
  const alive=move(run,'submit',result(run,{heartbeat:true}),30000);
  const draining=move(alive,'pause',{},61000);
  assert.equal(draining.status,'pausing');
  const expired=move(draining,'submit',result(run),90000);
  assert.equal(expired.status,'pausing');
  assert.equal(expired.tasks[0].quarantine.id,run.tasks[0].claim.id);
  assert.equal(expired.tasks[0].evidence.length,0);
  assert.throws(()=>move(expired,'submit',result(run),90001));
  const safe=move(expired,'submit',{taskId:'A',verified:true,reconcile:true,fingerprint:'base'},90002);
  assert.equal(safe.status,'paused');
  assert.throws(()=>move(safe,'resume',{verified:true,fingerprint:'changed'},100000));
  const resumed=move(safe,'resume',{verified:true,fingerprint:'base'},100000);
  assert.equal(resumed.resources.activeMs,90002);
  const ready=move(resumed,'retry',{taskId:'A',hypothesis:'worker reboot'},100001);
  assert.equal(move(ready,'next',{worker:'dev2'},100002).tasks[0].attempt,2);
});

test('isolated reservations reject overlap and allow independent work',()=>{
  const options={approvals:{...plan.approvals,worktrees:true},capabilities:{...plan.capabilities,worktrees:true}};
  const pair=(paths,resources=[])=>next(start({...options,tasks:[
    {...plan.tasks[0],resources:['db']},{...second,dependencies:[],paths,resources}
  ]}));
  assert.throws(()=>next(pair(['src/file']),'other'));
  assert.throws(()=>next(pair(['lib'],['db']),'other'));
  assert.equal(next(pair(['lib']),'other').tasks[1].claim.worker,'other');
});

test('independent amendment invalidates accepted work and keeps attempt sequence',()=>{
  const s=pass(start(),'dev');
  const amendment={replacement:plan,reason:'requirements',impact:'all',reviewer:'dev'};
  assert.throws(()=>move(s,'amend',amendment));
  const fresh=move(s,'amend',{...amendment,reviewer:'other'});
  assert.equal(fresh.tasks[0].evidence.length,0);
  assert.equal(fresh.inputRevision,2);
  assert.equal(next(fresh).tasks[0].claim.attempt,2);
});

test('local failure releases a clean workspace but shared risk blocks globally',()=>{
  const s=next(start({tasks:[plan.tasks[0],{...second,dependencies:[]}]}));
  const blocked=shared=>move(s,'submit',result(s,{failure:{code:'E04',reason:'missing dependency',shared},checks:[]}));
  assert.equal(next(blocked(false),'other').tasks[1].claim.worker,'other');
  assert.throws(()=>next(blocked(true),'other'));
});

test('cancellation remains terminal after a worker reports exhaustion',()=>{
  const s=move(next(start()),'cancel');
  const drained=move(s,'submit',result(s,{failure:{code:'E09',reason:'budget'},checks:[]}));
  assert.equal(drained.status,'cancelled');
  assert.throws(()=>move(drained,'resume',{verified:true,fingerprint:'base'}));
});

test('amendments preserve unresolved and already approved repair obligations',()=>{
  const zero={...plan,config:{limits:{repairs:0}}};
  const s=next(start(zero));
  const failed=move(s,'submit',result(s,{failure:{code:'E01',reason:'build'},checks:[]}));
  const amend=(state,replacement)=>move(state,'amend',{replacement,reviewer:'lead',reason:'limits',impact:'all'});
  assert.throws(()=>next(amend(failed,zero)));
  const ready=move(amend(failed,plan),'retry',{taskId:'A',hypothesis:'wrong version'});
  assert.throws(()=>next(amend(ready,zero)));
  assert.equal(next(amend(ready,plan)).tasks[0].repairs,1);
});

test('integration repairs charge both budgets only when claimed',()=>{
  const s=next(pass(pass(pass(start(),'dev'),'qa'),'review'),'lead');
  const failed=move(s,'submit',result(s,{failure:{code:'E02',reason:'regression'},checks:[]}));
  const ready=move(failed,'retry',{taskId:'A',hypothesis:'ordering'});
  assert.equal(ready.resources.integrationUsed,0);
  const amendment={replacement:plan,reviewer:'lead',reason:'limits',impact:'all'};
  const claimed=next(move(ready,'amend',amendment));
  assert.equal(claimed.resources.integrationUsed,1);
  assert.equal(claimed.tasks[0].repairs,1);
});
