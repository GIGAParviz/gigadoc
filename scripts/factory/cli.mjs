import {readFileSync,realpathSync,writeFileSync,mkdirSync} from 'node:fs'
import {join} from 'node:path'
import {createHash} from 'node:crypto'
import {read,runtime,events} from './store.mjs'
import {preview,act,safe,demand} from './host.mjs'
import {summary,history,markdown} from './reporter.mjs'
import {poll,viewer} from './controls.mjs'

const help=`GIGaDoc Factory · Node 22+
Read    preview status tasks inspect logs report dashboard
Control start next submit pause resume retry amend cancel poll
Options --root DIR --run ID --task ID --input FILE|- --json --output FILE
Mutations require an operationId. Claims, results and amendments also require expectedRevision.
Use the host workflow in references/factory/ for approvals and independent workers.`
const argv=process.argv.slice(2), json=argv.includes('--json')
const emit=x=>console.log(JSON.stringify(x,null,json?0:2))
async function main(){
 demand(Number(process.versions.node.split('.')[0])>=22,'Node 22+ required',4)
 const command=argv.shift()||'help'
 if(['help','-h','--help'].includes(command))return json?emit({schemaVersion:1,help}):console.log(help)
 const flags={}
 while(argv.length){
  const key=argv.shift()
  if(key==='--json')continue
  demand(['--run','--root','--task','--output','--input'].includes(key)&&argv.length&&!Object.hasOwn(flags,key),'Invalid arguments. '+help)
  flags[key]=argv.shift()
 }
 const root=realpathSync(flags['--root']||'.')
 const file=flags['--input']
 const input=file?JSON.parse(readFileSync(file==='-'?0:file,'utf8').replace(/^\uFEFF/,'')):{}
 demand(input&&typeof input==='object'&&!Array.isArray(input),'Expected JSON object')
 const run=flags['--run']
 if(command==='preview')return emit(summary(preview(root,input)))
 const mutation=['start','next','submit','pause','resume','retry','amend','cancel'].includes(command)
 demand(mutation||['status','inspect','tasks','logs','dashboard','poll','report'].includes(command),'Unknown command. '+help)
 let s
 if(mutation){
  const id=run||(command==='start'?'RUN-'+createHash('sha256').update(String(input.operationId)).digest('hex').slice(0,20):read(root)?.runId)
  demand(id,'No active run',4)
  s=act(root,id,command,input)
 }else s=read(root,run)
 demand(s,'Run not found. Use preview or start.',4)
 const out=summary(s),id=s.runId
 if(command==='start'||command==='status'||command==='next'){
  out.runtime=join(runtime(root),'runs',id)
 }
 if(command==='dashboard'){
  const {url}=await viewer(root,id)
  return json?emit({url}):console.log(url)
 }
 if(command==='poll')return emit({...out,control:poll(root,s,input)})
 if(command==='logs')return emit({...out,events:history(events(root,id))})
 if(command==='inspect'){
  const task=s.tasks.find(t=>t.id===flags['--task'])
  demand(task,'Select an existing --task ID')
  out.tasks=out.tasks.filter(t=>t.id===task.id)
 }
 if(command==='report'){
  const body=json?JSON.stringify(out,null,2):markdown(out)
  if(flags['--output']){
   const dest=flags['--output']
   demand(/^docs\/gigadoc\/reports\/[a-z0-9_-]+\.(md|json)$/i.test(dest)&&dest.endsWith(json?'.json':'.md'),'Choose a matching file under docs/gigadoc/reports/')
   mkdirSync(safe(root,'docs/gigadoc/reports'),{recursive:true})
   writeFileSync(safe(root,dest),body,{flag:'wx'})
  }
  return console.log(body)
 }
 if(json||['tasks','inspect'].includes(command))return emit(out)
 console.log(out.runId+' · '+out.status+' · revision '+out.revision)
 console.log(out.tasks.filter(t=>t.status==='done').length+'/'+out.tasks.length+' done')
 for(const t of out.tasks.filter(t=>t.claim||t.status==='blocked'))console.log(t.id,t.status,t.claim?.worker??'')
 console.log(out.nextAction)
 if(command==='start')console.log('Evidence directory:',join(runtime(root),'runs',id,'evidence'))
}
main().catch(e=>{
 const code=e.exitCode??(e instanceof SyntaxError?2:e.code?6:2)
 const message=e instanceof SyntaxError?'Invalid JSON input or state':e.message
 if(json)emit({schemaVersion:1,error:{code,message}})
 else console.error(message)
 process.exitCode=code
})
