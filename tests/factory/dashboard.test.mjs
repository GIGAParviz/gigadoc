import test from 'node:test'
import assert from 'node:assert/strict'
import { serve } from '../../scripts/factory/dashboard.mjs'
import { mkdtempSync, readFileSync, rmSync, writeFileSync, unlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { once } from 'node:events'
import { Worker } from 'node:worker_threads'
import { act } from '../../scripts/factory/host.mjs'
import { poll } from '../../scripts/factory/controls.mjs'
import { runtime } from '../../scripts/factory/store.mjs'

test('independent viewers serialize requests, preserve receipts and respect the writer lock', async t => {
  const root=mkdtempSync(join(tmpdir(),'factory-race-'))
  const runId='RUN-0042'
  const workers=[]
  t.after(async()=>{
    await Promise.all(workers.map(w=>w.terminate()))
    rmSync(root,{recursive:true,force:true})
  })
  const plan=JSON.parse(readFileSync(new URL('../../examples/factory/workshop.json',import.meta.url)))
  const state=act(root,runId,'start',{...plan,operationId:'start',expectedRevision:0,
    approvals:{design:'design',plan:'plan',run:'run',agents:true},capabilities:{tools:true,slots:2,agents:true}})
  const moduleURL=new URL('../../scripts/factory/controls.mjs',import.meta.url).href
  const viewers=await Promise.all([1,2].map(async()=>{
    const worker=new Worker(`
      const {parentPort,workerData}=require('node:worker_threads')
      import(workerData.moduleURL).then(async ({viewer})=>{
        const {url}=await viewer(workerData.root,workerData.runId)
        parentPort.postMessage(url)
      })
    `,{eval:true,workerData:{moduleURL,root,runId}})
    workers.push(worker)
    const [url]=await once(worker,'message')
    const html=await (await fetch(url)).text()
    const headers={origin:new URL(url).origin,'content-type':'application/json',
      'x-factory-token':html.match(/name="csrf" content="(\w+)"/)[1]}
    return {url,post:()=>fetch(url+'control',{method:'POST',headers,
      body:JSON.stringify({command:'pause',runId,expectedRevision:state.revision})})}
  }))
  poll(root,state,{})
  const lock=join(runtime(root),'factory.lock')
  writeFileSync(lock,'{}',{flag:'wx'})
  try { assert.equal((await viewers[0].post()).status,409) } finally { unlinkSync(lock) }
  const results=await Promise.all(viewers.map(v=>v.post()))
  assert.deepEqual(results.map(r=>r.status).sort(),[202,409])
  const {id}=await results.find(r=>r.ok).json()
  assert.ok(id)
  assert.equal(poll(root,state,{}).id,id)
  assert.throws(()=>poll(root,state,{id:'wrong',status:'rejected'}))
  poll(root,state,{id,status:'rejected'})
  const later=await (await viewers[1].post()).json()
  assert.notEqual(later.id,id)
  assert.equal(poll(root,state,{}).id,later.id)
  assert.deepEqual(await (await fetch(viewers[0].url+'ack/'+id)).json(),{id,status:'rejected'})
})

test('viewer isolates the session and queues only current, authorized requests', async t => {
  const state = { runId:'R', revision:2, status:'running', tasks:[{id:'A',title:'password=hidden',status:'blocked'}], private:'hidden' }
  const data = { state, connected:true, events:[{command:'start', input:'hidden', reason:'Bearer hidden'}] }
  const queued = []
  const { url, close } = await serve({ snapshot:()=>data, request:q=>queued.push(q) })
  t.after(close)
  const origin = new URL(url).origin
  assert.equal((await fetch(origin)).status,404)
  assert.equal((await fetch(url+'state',{headers:{origin:'https://example.com'}})).status,403)
  const html = await (await fetch(url)).text()
  const csrf = html.match(/name="csrf" content="(\w+)"/)[1]
  const headers = {origin,'content-type':'application/json','x-factory-token':csrf}
  const pause = {command:'pause',runId:'R',expectedRevision:2}
  const post = async (body, h=headers) => (await fetch(url+'control',{method:'POST',headers:h,body:JSON.stringify(body)})).status
  assert.equal(await post(pause,{...headers,'x-factory-token':'wrong'}),403)
  assert.equal(await post({...pause,command:'cancel'}),400)
  assert.equal(await post({...pause,input:'extra'}),400)
  assert.equal(await post({...pause,expectedRevision:1}),409)
  assert.equal(await post({...pause,runId:'x'}),409)
  assert.equal(await post({...pause,command:'retry',taskId:'x'}),409)
  data.connected = false
  assert.equal(await post(pause),409)
  data.connected = true
  assert.deepEqual(queued,[])
  assert.equal(await post(pause),202)
  data.control = {...pause,status:'pending'}
  assert.equal(await post(pause),409)
  data.control.status='rejected'
  const retry = {...pause,command:'retry',taskId:'A'}
  assert.equal(await post(retry),202)
  assert.deepEqual(queued,[pause,retry])
  const stream = await fetch(url+'events',{headers:{'Last-Event-ID':'0'}})
  const reader = stream.body.getReader()
  const first = new TextDecoder().decode((await reader.read()).value)
  await reader.cancel()
  assert.match(first,/id: \d+/)
  assert.match(first,/"revision":2/)
  assert.doesNotMatch(first,/hidden/)
})

test('viewer without a host never enables controls', async t => {
  const {url,close} = await serve({snapshot:()=>({connected:true,state:null})})
  t.after(close)
  const data = await (await fetch(url+'state')).json()
  assert.equal(data.writable,false)
  assert.equal(data.state,null)
})
