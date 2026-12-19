export function requireThat(ok,message,exitCode=2){
  if(!ok) throw Object.assign(new Error(message),{exitCode});
}
export const string = x=>typeof x==='string' && x.trim().length>0 && !/[\x00-\x1f]/.test(x);
export const object = x=>!!x && typeof x==='object' && !Array.isArray(x);
export function list(xs,empty=false){
  return Array.isArray(xs) && (empty || xs.length>0) && xs.every(string) && new Set(xs).size===xs.length;
}
const budgets={economy:[1,2,45],balanced:[3,3,120],performance:[5,4,240]};
export function configure(s,previous){
  const c=s.config={quality:'balanced',resources:'balanced',autonomy:'autonomous',...s.config};
  requireThat(['flexible','balanced','strict'].includes(c.quality) &&
    ['supervised','autonomous','full-auto'].includes(c.autonomy) &&
    string(c.resources) && Object.hasOwn(budgets,c.resources),'Unknown profile');
  const [slots,repairs,minutes]=budgets[c.resources];
  const defaults={slots,repairs,minutes,integrationRepairs:2,maxTokens:null,maxCostUSD:null,heartbeatMinutes:15};
  const limits=c.limits??{};
  requireThat(object(limits),'Invalid limits');
  for(const key of Object.keys(limits)){
    const v=limits[key];
    requireThat(Object.hasOwn(defaults,key) && (key.startsWith('max')?
      v===null || (Number.isFinite(v)&&v>=0) :
      Number.isSafeInteger(v)&&v>=(['slots','minutes','heartbeatMinutes'].includes(key)?1:0)), 'Invalid limit '+key);
  }
  c.limits={...defaults,...limits};
  const capacity=s.capabilities.slots;
  s.resources={...c.limits,slots:Number.isSafeInteger(capacity)?Math.max(0,Math.min(capacity,c.limits.slots)):0,
    activeMs:previous?.activeMs??0,integrationUsed:previous?.integrationUsed??0,
    basis:previous?.basis??'unavailable',tokens:previous?.tokens??null,costUSD:previous?.costUSD??null};
}
export function tick(s,i,now){
  const r=s.resources;
  requireThat(now>=s.updatedAt,'Clock moved backwards',6);
  if(['running','integrating','verifying','pausing','cancelling'].includes(s.status))
    r.activeMs+=now-s.updatedAt;
  s.updatedAt=now;
  if(i.usage){
    const u=i.usage;
    requireThat(['measured','estimated'].includes(u.basis),'Invalid usage basis');
    for(const k of ['tokens','costUSD']) if(u[k]!=null){
      requireThat(Number.isFinite(u[k])&&u[k]>=(r[k]??0),'Invalid cumulative '+k);
      r[k]=u[k];
    }
    r.basis=u.basis;
  }
  if(i.contextPercent!==undefined){
    requireThat(Number.isFinite(i.contextPercent)&&i.contextPercent>=0&&i.contextPercent<=100,'Invalid context');
    s.contextPercent=i.contextPercent;
  }
  const fraction=Math.max(r.activeMs/(r.minutes*60000),
    ...['tokens','costUSD'].map((k,j)=>{
      const cap=j?r.maxCostUSD:r.maxTokens;
      return cap===null?0:cap===0?1:(r[k]??0)/cap;
    }));
  r.warning=fraction>=0.8;
  s.warnings=[];
  if(r.warning) s.warnings.push('Budget at 80% or above. Checkpoint and serialize work.');
  const p=s.contextPercent;
  if(p>=50) s.warnings.push(p>=85?'Prepare handoff':p>=70?'Checkpoint':'Summarize outputs');
  if(fraction>=1 || p>=95) s.stop='pause';
}
