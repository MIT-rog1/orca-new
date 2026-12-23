const { spawn, spawnSync } = require('node:child_process')
const path = require('node:path')
const { existsSync } = require('node:fs')
const { setTimeout: wait } = require('node:timers/promises')

const app = path.resolve(__dirname, '../Orca.exe')
const cli = path.resolve(__dirname, '../resources/bin/orca.exe')
const folder = path.join(__dirname, 'session-migration')

function isMissingRuntime(error) {
  return /could not read orca runtime metadata|runtime_not_running|runtime_unreachable/i.test(`${error?.code ?? ''} ${error?.message ?? error}`)
}

function invoke(args) {
  const r = spawnSync(cli, [...args, '--environment', 'local', '--json'], {
    encoding: 'utf8', windowsHide: true, timeout: 30000
  })
  if (r.error) throw r.error
  try { return JSON.parse(r.stdout) }
  catch { throw Error(r.stderr || r.stdout || 'Orca 未返回结果') }
}

async function ensureRuntime(command, start, pause = wait, attempts = 30) {
  const ready = result => result.ok && result.result?.runtime?.reachable === true
  function check() {
    try {
      const result = command(['status'])
      if (!result.ok && result.error?.code === 'runtime_access_denied') {
        throw Error('Orca is running but the CLI connection was denied (EPERM). Run this installer normally from Windows Explorer under the same user account.')
      }
      return result
    }
    catch (error) {
      if (!isMissingRuntime(error)) throw error
      return { ok: false, result: { app: { running: false } } }
    }
  }
  const first = check()
  if (ready(first)) return
  if (!first.result?.app?.running) await start()
  for (let i = 0; i < attempts; i++) {
    await pause(2000)
    if (ready(check())) return
  }
  throw Error('Orca 启动后仍未建立运行时。请确认 Orca 桌面窗口能正常打开，并在同一个 Windows 用户下重试安装。')
}

function startOrca() {
  return new Promise((resolve, reject) => {
    const child = spawn(app, [], { detached: true, stdio: 'ignore', cwd: path.dirname(app) })
    child.once('error', reject)
    child.once('spawn', () => { child.unref(); resolve() })
  })
}

async function install(command = invoke, start = startOrca, pause = wait, update = false) {
  const request = update ? ['plugin', 'update', 'local.session-migration'] : ['plugin', 'install', folder]
  await ensureRuntime(command, start, pause)
  let r
  try { r = command(request) }
  catch (error) {
    if (!isMissingRuntime(error)) throw error
    await ensureRuntime(command, start, pause)
    r = command(request)
  }
  if (!r.ok && isMissingRuntime(r.error)) {
    await ensureRuntime(command, start, pause)
    r = command(request)
  }
  if (r.error?.code === 'approval_required') {
    const fingerprint = JSON.stringify(r.error).match(/ap1-[a-zA-Z0-9_-]+/)?.[0]
    if (!fingerprint) throw Error(r.error.message)
    r = command([...request, '--approve', fingerprint])
  }
  if (!r.ok) throw Error(r.error.message)
  console.log('插件已安装。')
  const opened = command(['plugin', 'open', 'local.session-migration', '--panel', 'session-migration'])
  if (!opened.ok) {
    if (opened.error?.code === 'no_workspace') {
      console.log('请在 Orca 中进入一个工作区，再从右侧栏打开「智能体迁移」。')
      return
    }
    throw Error('插件已安装，面板打开失败：' + opened.error.message)
  }
  console.log('已打开智能体迁移面板。')
}

if (require.main === module) {
  if (!existsSync(app) || !existsSync(cli)) {
    console.error('找不到 Orca 安装文件，请把安装器保留在 Orca/new 目录内。')
    process.exitCode = 1
  } else {
    console.log('正在检查 Orca 运行时，首次启动可能需要约一分钟…')
    install(invoke, startOrca, wait, process.argv.includes('--update')).catch(e => { console.error(e.message); process.exitCode = 1 })
  }
}
module.exports = { ensureRuntime, install }
