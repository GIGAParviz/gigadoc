import test from 'node:test'
import fs from 'node:fs'
import { syncBuiltinESMExports } from 'node:module'
import assert from 'node:assert/strict'
import { appendFileSync, mkdtempSync, mkdirSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { execFileSync } from 'node:child_process'
import { events, read, runtime, transact } from '../../scripts/factory/store.mjs'

function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), 'factory بررسی '))
  t.after(() => rmSync(root, {recursive:true, force:true}))
  const base = runtime(root)
  const dir = join(base,'runs','R1')
  return { root, base, dir, log:join(dir,'events.jsonl'), snapshot:join(dir,'state.json') }
}
const start = {command:'start', operationId:'op1', input:{a:1,b:2}}
const pause = {command:'pause', operationId:'op2', expectedRevision:1, input:{}}
const init = () => ({status:'running'})
const paused = s => ({...s,status:'paused'})

test('git init cannot hide existing private history or admit a second writer', t=>{
  const {root,log} = fixture(t)
  transact(root,'R1',start,init)
  const before = readFileSync(log)
  execFileSync('git',['-C',root,'init'],{stdio:'pipe'})
  assert.throws(()=>read(root),{exitCode:6,message:/private runtime/i})
  assert.throws(()=>transact(root,'R2',start,init),{exitCode:6})
  assert.deepEqual(readFileSync(log),before)
  assert.equal(fs.existsSync(join(root,'.git','gigadoc')),false)
})

for (const method of ['writeFileSync','fsyncSync']) {
  test('failed lock '+method+' leaves the next writer unblocked', t=>{
    const {root,base} = fixture(t)
    const original = fs[method]
    try {
      fs[method] = () => {throw Object.assign(new Error('disk full'),{code:'ENOSPC'})}
      syncBuiltinESMExports()
      assert.throws(()=>transact(root,'R1',start,init),{exitCode:6})
    } finally {
      fs[method] = original
      syncBuiltinESMExports()
    }
    assert.equal(fs.existsSync(join(base,'factory.lock')),false)
    assert.equal(transact(root,'R1',start,init).revision,1)
  })
}

test('reads are pure and path or version mistakes fail closed', t => {
  const {root} = fixture(t)
  assert.equal(read(root), null)
  assert.deepEqual(events(root), [])
  for (const id of ['..','a/b','C:temp','NUL','r\\x','a.','']) {
    assert.throws(() => read(root,id), {exitCode:2})
  }
  assert.deepEqual(readdirSync(root),[])
  assert.throws(() => transact(root,'R1',pause,paused), {exitCode:3})
})

test('replay returns original result, even after later changes', t => {
  const {root,base,snapshot} = fixture(t)
  const first = transact(root,'R1',start,init)
  assert.equal(first.revision,1)
  assert.throws(() => transact(root,'R2',start,init), {exitCode:3})
  assert.throws(() => transact(root,'R1',{...start,input:{}},init), {exitCode:3})
  const second = transact(root,'R1',pause,paused)
  assert.deepEqual(transact(root,'R1',{...start,input:{b:2,a:1}},assert.fail), first)
  assert.throws(() => transact(root,'R1',{...pause,operationId:'fresh'},paused), {exitCode:3})
  rmSync(snapshot)
  rmSync(join(base,'active.json'))
  assert.deepEqual(read(root),second)
  assert.deepEqual(transact(root,'R1',start,assert.fail),first)
  assert.deepEqual(JSON.parse(readFileSync(snapshot,'utf8')),second)
  assert.equal(JSON.parse(readFileSync(join(base,'active.json'),'utf8')).revision,2)
  assert.deepEqual(events(root).map(e=>e.revision),[1,2])
  assert.ok(events(root).every(e=>!e.state))
})

test('a failed transition leaves no claim, terminal runs remain inspectable', t => {
  const {root} = fixture(t)
  const initial = transact(root,'R1',start,init)
  assert.throws(()=>transact(root,'R1',pause,()=>{ throw Object.assign(new Error('blocked'),{exitCode:4}) }),{exitCode:4})
  assert.deepEqual(read(root),initial)
  const terminal = transact(root,'R1',{...pause,command:'cancel'},()=>({status:'cancelled'}))
  transact(root,'R2',{...start,operationId:'new'},init)
  assert.equal(read(root).runId,'R2')
  assert.deepEqual(read(root,'R1'),terminal)
  assert.throws(()=>transact(root,'R1',{command:'resume',operationId:'resume'},init),{exitCode:3})
})

test('incompatible schema and journal truncation stop recovery', t=>{
  const {root,snapshot,log} = fixture(t)
  const first = transact(root,'R1',start,init)
  writeFileSync(snapshot,JSON.stringify({...first,schemaVersion:2}))
  assert.throws(()=>read(root),{exitCode:6})
  writeFileSync(snapshot,JSON.stringify(first))
  writeFileSync(log,'')
  assert.throws(()=>read(root),{exitCode:6})
})

test('live and ambiguous locks prevent nested updates', t => {
  const {root,base} = fixture(t)
  transact(root,'R1',start,() => {
    assert.throws(() => transact(root,'R2',start,init), {exitCode:3})
    return init()
  })
  writeFileSync(join(base,'factory.lock'),'???')
  assert.throws(() => transact(root,'R1',pause,paused), {exitCode:3})
})

test('torn tail is isolated on write and damaged history is rejected', t => {
  const {root,dir,log} = fixture(t)
  transact(root,'R1',start,init)
  appendFileSync(log,'{"broken"')
  assert.equal(read(root).revision,1)
  assert.ok(readFileSync(log,'utf8').endsWith('{"broken"'))
  transact(root,'R1',pause,paused)
  assert.ok(readdirSync(dir).some(name=>name.includes('torn')))
  writeFileSync(log,readFileSync(log,'utf8').split('\n').slice(1).join('\n'))
  assert.throws(()=>read(root),{exitCode:6})
})

test('links cannot redirect private writes', t=>{
  const {root}=fixture(t)
  const target = join(root,'other')
  mkdirSync(target)
  symlinkSync(target,join(root,'.gigadoc'),'junction')
  assert.throws(()=>transact(root,'R1',start,init),{exitCode:6})
  assert.deepEqual(readdirSync(target),[])
})

test('Git worktrees share the same private writer and active run', t=>{
  const {root} = fixture(t)
  const git = (...args) => execFileSync('git',['-C',root,...args],{stdio:'pipe'})
  git('init')
  git('-c','user.name=test','-c','user.email=test@example.org','commit','--allow-empty','-m','test')
  const linked = join(root,'linked')
  git('worktree','add','--detach',linked)
  assert.equal(runtime(linked),runtime(root))
  transact(root,'R1',start,init)
  assert.throws(()=>transact(linked,'R2',start,init),{exitCode:3})
  assert.equal(read(linked).runId,'R1')
})
