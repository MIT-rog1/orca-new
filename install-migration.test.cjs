const test = require('node:test')
const assert = require('node:assert/strict')
const { ensureRuntime, install } = require('./install-migration.cjs')
const state = (running, reachable) => ({ ok: true, result: { app: { running }, runtime: { reachable } } })
const pause = async () => {}
test('already running skips startup', async () => {
  await ensureRuntime(() => state(true, true), () => assert.fail('unexpected start'), pause)
})
test('starts once and waits for runtime before installing', async () => {
  let starts = 0, checks = 0
  const calls = []
  await install(args => {
    calls.push(args)
    if (args[0] === 'status') return state(checks > 0, ++checks >= 3)
    if (args[1] === 'install' && !args.includes('--approve')) return { ok: false, error: {code:'approval_required', message:'--approve ap1-test'} }
    return { ok:true }
  }, async () => { starts++ }, pause)
  assert.equal(starts, 1)
  assert.equal(checks, 3)
  assert.equal(calls[3][1], 'install')
  assert.ok(calls[4].includes('ap1-test'))
  assert.equal(calls[5][1], 'open')
})
test('runtime timeout stops before install', async () => {
  await assert.rejects(ensureRuntime(() => state(true,false), () => assert.fail('already running'), pause, 2), /未建立运行时/)
})

test('missing runtime metadata is transient while Orca starts', async () => {
  let checks = 0, starts = 0
  await ensureRuntime(() => {
    if (++checks < 3) throw Error('Could not read Orca runtime metadata at orca-runtime.json.')
    return state(true, true)
  }, async () => { starts++ }, pause)
  assert.equal(starts, 1)
  assert.equal(checks, 3)
})

test('runtime disappears immediately before install and is checked again', async () => {
  let status = 0, installs = 0
  await install(args => {
    if (args[0] === 'status') { status++; return state(true, true) }
    if (args[1] === 'install' && ++installs === 1) throw Error('Could not read Orca runtime metadata at orca-runtime.json.')
    return {ok: true}
  }, () => assert.fail('already running'), pause)
  assert.equal(status, 2)
  assert.equal(installs, 2)
})

test('permission denied is reported without starting Orca', async () => {
  await assert.rejects(ensureRuntime(() => ({ok:false,error:{code:'runtime_access_denied'}}), () => assert.fail('must not restart'), pause), /EPERM/)
})

test('update re-copies existing local plugin and opens panel', async () => {
  const calls=[]
  await install(args=>{calls.push(args);return args[0]==='status'?state(true,true):{ok:true}},()=>assert.fail('already running'),pause,true)
  assert.deepEqual(calls[1],['plugin','update','local.session-migration'])
  assert.equal(calls[2][1],'open')
})
