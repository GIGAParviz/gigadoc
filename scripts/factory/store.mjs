import * as fs from 'node:fs'
import { basename, dirname, join } from 'node:path'
import { hostname } from 'node:os'
import { createHash, randomUUID } from 'node:crypto'
import { execFileSync } from 'node:child_process'

function fail(message, exitCode = 6) {
  throw Object.assign(new Error(message), {exitCode})
}

function guarded(action) {
  try { return action() }
  catch (error) {
    if (error.exitCode) throw error
    fail('Factory storage failure (' + (error.code ?? 'invalid data') + '). Inspect local history before resuming.')
  }
}

function check(path, directory = false) {
  const stat = fs.lstatSync(path,{throwIfNoEntry:false})
  if (!stat) return false
  if (directory ? !stat.isDirectory() : !stat.isFile() || stat.nlink !== 1)
    fail('Unsafe Factory storage path or link')
  return true
}

function checkLegacyRuntime(root) {
  let path = root
  for (const part of ['.gigadoc','factory','runtime']) {
    path = join(path,part)
    if (!check(path,true)) return
  }
  if (fs.readdirSync(path).length)
    fail('Existing private runtime at '+path+'. Exclude it from Git, stop writers and reconcile its history with the shared Git runtime before continuing.')
}

function location(root, create = false) {
  let base = fs.realpathSync.native(root)
  check(base,true)
  let name = '.gigadoc'
  // Resolve from the common Git directory even when an individual worktree
  // ignores runtime. A change to ignore rules must never split a writer lock.
  for (let path = base;; path = dirname(path)) {
    const marker = join(path,'.git')
    const stat = fs.lstatSync(marker,{throwIfNoEntry:false})
    if (stat) {
      if (stat.isSymbolicLink()) fail('Unsafe Git directory link')
      const env = {...process.env}
      for (const key of Object.keys(env)) if (/^GIT_/i.test(key)) delete env[key]
      let common
      try {
        common = execFileSync('git',['-C',path,'rev-parse','--path-format=absolute','--git-common-dir'],
          {env, encoding:'utf8', stdio:'pipe', windowsHide:true}).trimEnd()
      } catch {
        fail('Git cannot resolve shared project storage. Check Git availability and project access.',4)
      }
      for (let project = base;; project = dirname(project)) {
        checkLegacyRuntime(project)
        if (project === path) break
      }
      base = fs.realpathSync.native(common)
      // A linked worktree must also notice history in the main checkout.
      if (basename(base) === '.git' && dirname(base) !== path) checkLegacyRuntime(dirname(base))
      name = 'gigadoc'
      break
    }
    if (dirname(path) === path) break
  }
  for (const part of [name,'factory','runtime']) {
    base = join(base,part)
    if (!check(base,true) && create) fs.mkdirSync(base,{recursive:true, mode:0o700})
  }
  return base
}

export function runtime(root) {
  return guarded(()=>location(root))
}

function validateId(id) {
  if (typeof id !== 'string' || !/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,99}$/.test(id) ||
      /^(con|prn|aux|nul|com\d|lpt\d)$/i.test(id)) fail('Invalid run ID',2)
}

function digest(value) {
  return createHash('sha256').update(JSON.stringify(value, (_,v) =>
    v && typeof v === 'object' && !Array.isArray(v)
      ? Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])) : v)).digest('hex')
}

function parse(data) {
  const value = JSON.parse(data)
  if (value?.schemaVersion !== 1) fail('Unsupported storage schema. Recover with a compatible Factory version.')
  return value
}

// Each line contains a complete checkpoint. A newline commits the frame.
// Never trust a snapshot ahead of the journal or divergent at its revision.
function history(dir,id) {
  const file = join(dir,'events.jsonl')
  const snapshot = join(dir,'state.json')
  // Readers inspect files in reverse publication order. A concurrent writer
  // may advance the journal while a dashboard poll holds the old snapshot.
  const saved = check(snapshot) ? parse(fs.readFileSync(snapshot,'utf8')) : null
  const data = check(file) ? fs.readFileSync(file) : Buffer.alloc(0)
  const offset = data.lastIndexOf(10)+1
  const entries = []
  const operations = new Map()
  for (const line of data.toString('utf8',0,offset).split('\n').slice(0,-1)) {
    const {hash,...event} = parse(line)
    if (event.revision !== entries.length+1 || event.runId !== id ||
        event.state?.schemaVersion !== 1 || event.state.runId !== id ||
        event.state.revision !== event.revision || operations.has(event.operationId) ||
        event.previous !== (entries.at(-1)?.hash ?? null) || hash !== digest(event))
      fail('Conflicting or incomplete event history. Restore verified records.')
    const entry = {...event,hash}
    entries.push(entry)
    operations.set(event.operationId,entry)
  }
  if (saved) {
    const checkpoint = entries[saved.revision-1]
    if (!checkpoint || digest(saved) !== digest(checkpoint.state))
      fail('Snapshot conflicts with the journal. Inspect both before recovery.')
  }
  return {entries,operations,file,dir,snapshot,offset,tail:data.subarray(offset),state:entries.at(-1)?.state}
}

function catalog(base) {
  const runs = join(base,'runs')
  const pointer = join(base,'active.json')
  const index = check(pointer) ? parse(fs.readFileSync(pointer,'utf8')) : null
  const all = new Map()
  let active, latest
  if (check(runs,true)) {
    for (const id of fs.readdirSync(runs)) {
      validateId(id)
      const dir = join(runs,id)
      check(dir,true)
      const h = history(dir,id)
      all.set(id,h)
      if (!h.state) continue
      if (!['completed','cancelled','failed'].includes(h.state.status.toLowerCase())) {
        if (active) fail('Multiple active runs. Reconcile before continuing.')
        active = h
      }
      if (!latest || latest.entries.at(-1).timestamp < h.entries.at(-1).timestamp) latest = h
    }
  }
  if (index) {
    const indexed = all.get(index.runId)
    if (!indexed?.state || indexed.state.revision < index.revision)
      fail('Missing journal for indexed run. Restore local evidence.')
    if (indexed.entries.at(-1).timestamp === latest.entries.at(-1).timestamp) latest = indexed
  }
  return {all,current:active ?? latest,active,runs,pointer,index}
}

function select(root,id) {
  if (id !== undefined) validateId(id)
  const {all,current} = catalog(location(root))
  return id === undefined ? current : all.get(id)
}

export function read(root,id) {
  return guarded(()=>select(root,id)?.state ?? null)
}

export function events(root,id) {
  return guarded(()=>(select(root,id)?.entries ?? []).map(
    ({state,previous,hash,fingerprint,...metadata}) => metadata))
}

function flush(file,data,flags='wx') {
  const fd = fs.openSync(file,flags,0o600)
  try {
    try {
      fs.writeFileSync(fd,data)
      fs.fsyncSync(fd)
    } finally { fs.closeSync(fd) }
  } catch (error) {
    // Only an exclusive open that succeeded above grants ownership.
    // Keep partially appended journal data for torn-tail recovery.
    if (flags === 'wx') fs.unlinkSync(file)
    throw error
  }
}

function replace(file,value) {
  const temp = file+'.'+randomUUID()+'.tmp'
  flush(temp,JSON.stringify(value)+'\n')
  fs.renameSync(temp,file)
}

export function lock(base,action) {
  const file = join(base,'factory.lock')
  check(file)
  try { flush(file,JSON.stringify({hostname:hostname(),pid:process.pid,timestamp:new Date().toISOString()})) }
  catch (error) {
    if (error.code !== 'EEXIST') throw error
    // Even a dead PID cannot justify unlinking a lock by path: another
    // recovery process may already have replaced it.
    let owner = 'unknown'
    try {
      const info = JSON.parse(fs.readFileSync(file,'utf8'))
      if (info.hostname === hostname() && Number.isSafeInteger(info.pid) && info.pid > 0) {
        try { process.kill(info.pid,0); owner = 'live' }
        catch (e) { if (e.code === 'ESRCH') owner = 'absent' }
      }
    } catch {}
    fail('Factory locked (owner '+owner+'). Verify writer exit and archive stale lock before retrying.',3)
  }
  try { return action() } finally { fs.unlinkSync(file) }
}

export function transact(root,runId,operation,update) {
  validateId(runId)
  const {command,operationId,expectedRevision,input} = operation ?? {}
  if (typeof operationId !== 'string' || !operationId.trim() || operationId.length > 200 ||
      typeof command !== 'string' || !/^[a-z]+$/.test(command)) fail('Invalid operation',2)
  if ((expectedRevision !== undefined || ['next','submit','amend'].includes(command)) &&
      (!Number.isSafeInteger(expectedRevision) || expectedRevision < 0)) fail('Invalid or missing expected revision',2)

  return guarded(()=>{
    const fingerprint = digest({command,expectedRevision,input})
    const base = location(root,true)
    return lock(base,()=>{
      const {all,active,current,runs,pointer,index} = catalog(base)
      for (const id of all.keys())
        if (id !== runId && id.toLowerCase() === runId.toLowerCase()) fail('Ambiguous run ID',3)
      const dir = join(runs,runId)
      const h = all.get(runId) ?? history(dir,runId)
      const prior = h.operations.get(operationId)
      if (prior) {
        if (prior.fingerprint !== fingerprint) fail('Operation ID reused with different input',3)
        // A previous attempt may have flushed the journal, then lost its
        // snapshot or index. Repair only projections, never rerun the action.
        if (!check(h.snapshot) || parse(fs.readFileSync(h.snapshot,'utf8')).revision !== h.state.revision)
          replace(h.snapshot,h.state)
        if (h === current && (index?.runId !== runId || index.revision !== h.state.revision))
          replace(pointer,{schemaVersion:1,runId,revision:h.state.revision})
        return prior.state
      }
      if (command === 'start' ? h.state || active : !h.state || h !== active)
        fail('Run missing, already started, terminal or another run active',3)
      if (expectedRevision !== undefined && expectedRevision !== h.entries.length)
        fail('Stale revision. Refresh before retrying.',3)

      const revision = h.entries.length+1
      const next = update(h.state ?? null)
      if (typeof next?.status !== 'string' || (next.schemaVersion !== undefined && next.schemaVersion !== 1))
        fail('Invalid transition result',2)
      const state = JSON.parse(JSON.stringify({...next,schemaVersion:1,revision,runId}))
      const event = {schemaVersion:1,runId,revision,operationId,command,status:state.status,
        timestamp:new Date().toISOString(),actor:'controller',reason:command,taskId:input?.taskId ?? null,
        fingerprint,previous:h.entries.at(-1)?.hash ?? null,state}

      if (!check(runs,true)) fs.mkdirSync(runs,{mode:0o700})
      if (!check(dir,true)) fs.mkdirSync(dir,{mode:0o700})
      if (h.tail.length) {
        flush(join(dir,'torn-'+randomUUID()),h.tail)
        fs.truncateSync(h.file,h.offset)
      }
      flush(h.file,JSON.stringify({...event,hash:digest(event)})+'\n','a')
      replace(h.snapshot,state)
      replace(pointer,{schemaVersion:1,runId,revision})
      return state
    })
  })
}
