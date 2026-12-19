import { createServer } from 'node:http'
import { randomBytes } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { once } from 'node:events'

const token = () => randomBytes(32).toString('hex')
const list = value => Array.isArray(value) ? value : []
function safe(value) {
  if (typeof value !== 'string') return typeof value === 'number' || typeof value === 'boolean' ? value : null
  if (/-----BEGIN .*PRIVATE KEY|(?:password|secret|token|api[-_]?key|authorization)["']?\s*[:=]|\bbearer\s+|:\/\/[^/\s]+@|\b(?:gh[pousr]_|github_pat_|sk-|AKIA)/i.test(value)) return '[redacted]'
  return value.slice(0,2048)
}
function pick(obj, fields) {
  return Object.fromEntries(fields.split(' ').filter(k=>obj?.[k]!=null).map(k=>[k,safe(obj[k])]))
}
const detail = 'status gate taskId owner worker role code expected actual reason outcome attempt requirement artifact exitCode id'
function evidence(item) {
  return {
    ...pick(item, detail+' stale at startedAt inputRevision'),
    failure:pick(item?.failure, detail),
    checks:list(item?.checks).map(c=>pick(c,detail))
  }
}
function project(state) {
  if (!state) return null
  const limits = 'slots minutes repairs activeMs tokens costUSD basis maxTokens maxCostUSD'
  return {
    ...pick(state,'schemaVersion runId revision project status nextAction elapsedMs'),
    config:pick(state.config,'quality resources autonomy'),
    resources:{...pick(state.config?.limits,limits),...pick(state.resources,limits)},
    usage:pick(state.usage,'tokens costUSD kind'),
    gates:Object.fromEntries(Array.from({length:8},(_,i)=>{
      const key = 'G'+i, gate = state.gates?.[key]
      const proof = gate?.evidence
      return [key,{...pick(gate,detail),evidence:proof?[proof].flat().map(evidence):[]}]
    })),
    tasks:list(state.tasks).map(task=>({
      ...pick(task,'id title status attempt repairs'),
      dependencies:list(task.dependencies).map(safe), requirements:list(task.requirements).map(safe),
      claim:task.claim ? pick(task.claim,'worker role') : null,
      evidence:list(task.evidence).map(evidence), failure:pick(task.failure,detail)
    }))
  }
}

async function bodyOf(req) {
  let raw = ''
  req.setEncoding('utf8')
  for await (const chunk of req) {
    raw += chunk
    if (raw.length>4096) return null
  }
  try { return JSON.parse(raw) } catch { return null }
}

export async function serve({snapshot, request, receipt}) {
  const base = '/'+token()+'/', csrf = token(), nonce = token()
  const html = (await readFile(new URL('../../assets/factory-dashboard.html',import.meta.url),'utf8'))
    .replace('SESSION_TOKEN',csrf).replace('SCRIPT_NONCE',nonce)
  function current() {
    const {state,events,connected,control,project:name} = snapshot()
    const view = project(state)
    return {
      state:view,project:safe(name),connected:connected===true,
      writable:!!state && connected===true && typeof request==='function',
      control:pick(control,'id command taskId status expectedRevision'),
      events:list(events).map(e=>pick(e,'revision timestamp command reason status taskId actor'))
    }
  }
  const streams = new Set()
  let sequence = 0
  function broadcast(targets) {
    let data
    try { data = JSON.stringify(current()) } catch { data = '{"stale":true}' }
    const frame = 'id: '+(++sequence)+'\ndata: '+data+'\n\n'
    for (const res of targets) if (!res.writableNeedDrain) res.write(frame)
  }
  const server = createServer(async (req,res)=>{
    res.setHeader('Cache-Control','no-store')
    res.setHeader('Referrer-Policy','no-referrer')
    res.setHeader('X-Content-Type-Options','nosniff')
    res.setHeader('Cross-Origin-Resource-Policy','same-origin')
    res.setHeader('Content-Security-Policy',"default-src 'none'; script-src 'nonce-"+nonce+"'; style-src 'unsafe-inline'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'")
    const send = (code,data='',type='text/plain') => res.writeHead(code,{'Content-Type':type+'; charset=utf-8'}).end(data)
    try {
      const headers = req.headers
      if (headers.host!==host || (headers.origin!==undefined && headers.origin!==origin)) return send(403)
      if (!req.url.startsWith(base)) return send(404)
      const route = req.url.slice(base.length)
      if (req.method==='GET') {
        if (route==='') return send(200,html,'text/html')
        if (route==='state') return send(200,JSON.stringify(current()),'application/json')
        if (receipt && /^ack\/[a-f0-9-]{36}$/.test(route)) {
          const id=route.slice(4), ack=receipt(id)
          if (ack?.id!==id || !['accepted','rejected'].includes(ack.status)) return send(404)
          return send(200,JSON.stringify({id,status:ack.status}),'application/json')
        }
        if (route==='events') {
          res.writeHead(200,{'Content-Type':'text/event-stream'})
          streams.add(res)
          res.on('close',()=>streams.delete(res))
          broadcast([res]) // Always send a complete snapshot, including on reconnect.
          return
        }
      }
      if (req.method!=='POST' || route!=='control') return send(404)
      if (headers.origin!==origin || headers['x-factory-token']!==csrf || headers['content-type']!=='application/json') return send(403)
      const input = await bodyOf(req)
      const retry = input?.command==='retry'
      if (!['pause','resume','retry'].includes(input?.command) ||
          typeof input.runId!=='string' || !Number.isSafeInteger(input.expectedRevision) ||
          (retry && typeof input.taskId!=='string') || Object.keys(input).length!==(retry?4:3)) return send(400)
      const {writable,state,control} = current()
      if (!writable || control.status==='pending' || state.runId!==input.runId ||
          state.revision!==input.expectedRevision || (retry && !state.tasks.some(t=>t.id===input.taskId))) return send(409)
      const result=request(input)
      if (result?.queued===false) return send(409)
      send(202,JSON.stringify({id:result?.id}),'application/json')
      if (streams.size) broadcast(streams)
    } catch { send(409) }
  })
  server.listen(0,'127.0.0.1')
  await once(server,'listening')
  const host = '127.0.0.1:'+server.address().port, origin = 'http://'+host
  const timer = setInterval(()=>{ if (streams.size) broadcast(streams) },2000)
  return {
    url:origin+base,
    close:()=>new Promise(resolve=>{
      clearInterval(timer)
      server.close(resolve)
      server.closeAllConnections()
    })
  }
}
