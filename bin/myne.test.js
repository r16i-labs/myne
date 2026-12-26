const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs/promises')
const http = require('node:http')
const path = require('node:path')
const { once } = require('node:events')
const { checkedPath, createHandler } = require('./myne')

async function fixture(t) {
  const home = await fs.mkdtemp(path.join(__dirname, 'fixture-'))
  t.after(() => fs.rm(home, { recursive: true, force: true }))
  for (const dir of ['data/projects/a', 'data/sessions', '.claude-work', '.claude_test', '.codex/sessions',
    '.codex/archived_sessions', 'Library/Application Support/Claude-Test/local-agent-mode-sessions']) {
    await fs.mkdir(path.join(home, dir), { recursive: true })
  }
  await fs.symlink(path.join(home, 'data'), path.join(home, '.claude'), 'dir')
  for (const file of ['data/projects/a/file.jsonl', 'data/sessions/ok.json', 'data/sessions/skip.txt',
    'data/private', '.codex/state_5.sqlite', '.codex/sessions/log', '.codex/archived_sessions/log']) {
    await fs.writeFile(path.join(home, file), 'test')
  }
  await fs.symlink('../../private', path.join(home, 'data/projects/a/internal'))
  await fs.symlink('../../../.codex/sessions/log', path.join(home, 'data/projects/a/external'))
  return home
}

test('Claude rejects traversal, absolute paths, root listings and unrelated files before lookup', async () => {
  const root = { base: __dirname, kind: 'claude' }
  for (const rel of ['/projects/a', 'C:/projects/a', 'projects/../x', 'projects/..\\x', 'projects/x\0',
    'sessions/a/b.json', 'sessions/a.txt', 'settings.json', 'history.jsonl', 'projects/./a', 'projects//a']) {
    assert.equal(await checkedPath(root, rel, false), null, rel)
  }
  assert.equal(await checkedPath(root, '', true), null)
})

test('real paths must stay in the allowed subtree, including after root resolution', async t => {
  const home = await fixture(t)
  const base = await fs.realpath(path.join(home, '.claude'))
  const root = { base, kind: 'claude' }
  assert.equal(await checkedPath(root, 'projects/a/file.jsonl', false), path.join(base, 'projects/a/file.jsonl'))
  for (const name of ['internal', 'external']) {
    assert.equal(await checkedPath(root, 'projects/a/' + name, false), null)
  }
  assert.equal(await checkedPath({ base, kind: 'cowork' }, '', true), base)
  assert.equal(await checkedPath({ base, kind: 'cowork' }, 'projects/a/external', false), null)
})

test('Codex exposes only the thread index and the two log directories', async t => {
  const home = await fixture(t)
  const base = await fs.realpath(path.join(home, '.codex'))
  const root = { base, kind: 'codex' }
  for (const rel of ['state_5.sqlite', 'sessions/log', 'archived_sessions/log']) {
    assert.equal(await checkedPath(root, rel, false), path.join(base, rel))
  }
  for (const rel of ['auth.json', 'history.jsonl', 'state_5.sqlite-wal', 'sessions2/log']) {
    assert.equal(await checkedPath(root, rel, false), null)
  }
  assert.equal(await checkedPath(root, 'state_5.sqlite', true), null)
})

async function start(t) {
  const home = await fixture(t)
  const server = http.createServer()
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => server.close())
  const { port } = server.address()
  server.on('request', createHandler({ home, port, telemetry: false, next: (_, res) => res.end() }))
  function request(route, headers = {}, method = 'GET') {
    return new Promise((resolve, reject) => {
      http.get({ host: '127.0.0.1', port, path: route, headers, method }, res => {
        const chunks = []
        res.on('data', chunk => chunks.push(chunk))
        res.on('end', () => resolve({ status: res.statusCode, headers: res.headers,
          json: () => JSON.parse(Buffer.concat(chunks)) }))
      }).on('error', reject)
    })
  }
  return { home, port, request }
}

test('Host on pages and API, Origin, fetch site, methods and no CORS', async t => {
  const { port, request } = await start(t)
  const route = '/__myne/roots'
  for (const url of ['/', route]) {
    for (const host of ['localhost', '127.0.0.1:0', 'evil.example:' + port]) {
      assert.equal((await request(url, { host })).status, 403)
    }
  }
  for (const origin of ['null', 'https://evil.example', 'http://localhost:0']) {
    assert.equal((await request(route, { origin })).status, 403)
  }
  assert.equal((await request(route, { 'sec-fetch-site': 'cross-site' })).status, 403)
  assert.equal((await request(route, {}, 'POST')).status, 405)
  const res = await request(route, { host: 'localhost:' + port, origin: 'http://127.0.0.1:' + port }, 'HEAD')
  assert.equal(res.status, 200)
  assert.equal(Object.keys(res.headers).some(h => h.startsWith('access-control-')), false)
})

test('discovery refreshes, hides paths and supports symlinked roots', async t => {
  const { home, request } = await start(t)
  await fs.symlink(path.join(home, 'data'), path.join(home, '.claude-alias'), 'dir')
  const { roots } = (await request('/__myne/roots')).json()
  assert.deepEqual(roots.map(r => r.id), ['claude', 'claude-work', 'claude_test', 'codex', 'cowork'])
  assert.deepEqual(roots[0], { id: 'claude', name: '.claude', kind: 'claude' })
  assert.equal(JSON.stringify(roots).includes(home), false)
  await fs.mkdir(path.join(home, '.claude-new'))
  assert.equal((await request('/__myne/roots')).json().roots.length, 6)
  assert.deepEqual((await request('/__myne/config')).json(), { telemetry: false })
})

test('discovery deduplicates aliases only within the same agent kind', async t => {
  const { home, request } = await start(t)
  for (const alias of ['.claude-link', '.claude-other']) {
    await fs.symlink(path.join(home, '.codex'), path.join(home, alias), 'dir')
  }
  const { roots } = (await request('/__myne/roots')).json()
  assert.deepEqual(roots.map(r => r.id), ['claude', 'claude-link', 'claude-work', 'claude_test', 'codex', 'cowork'])
})

test('list filters links and disallowed files, includes metadata and distinguishes 403/404', async t => {
  const { request } = await start(t)
  const list = '/__myne/list?root=claude&path='
  const file = '/__myne/file?root=claude&path='
  const entries = (await request(list + 'projects/a')).json()
  assert.deepEqual(entries.map(e => e.name), ['file.jsonl'])
  assert.equal(entries[0].size, 4)
  assert.ok(entries[0].mtime > 0)
  assert.deepEqual((await request(list + 'sessions')).json().map(e => e.name), ['ok.json'])
  assert.equal((await request(list + 'projects/missing')).status, 404)
  assert.equal((await request(file + 'projects/missing')).status, 404)
  assert.equal((await request(file + 'projects/%2e%2e/private')).status, 403)
  assert.equal((await request('/__myne/file?root=nope&path=x')).status, 404)
  const res = await request(file + 'projects/a/file.jsonl')
  assert.equal(res.status, 200)
  assert.equal(res.headers['content-type'], 'application/octet-stream')
  assert.equal(res.headers['cache-control'], 'no-store')
})

test('a replacement between validation and open is refused for files and directories', async t => {
  const { home, request } = await start(t)
  const open = fs.open
  for (const [action, rel] of [['file', 'projects/a/file.jsonl'], ['list', 'projects/a']]) {
    const target = path.join(home, 'data', rel)
    fs.open = async (...args) => {
      await fs.rename(target, target + '.old')
      if (action === 'list') await fs.mkdir(target)
      else await fs.writeFile(target, 'replacement')
      return open(...args)
    }
    try {
      assert.equal((await request('/__myne/' + action + '?root=claude&path=' + rel)).status, 403)
    } finally {
      fs.open = open
    }
  }
})

test('creating files during a listing leaves the busy folder readable', async t => {
  const { home, request } = await start(t)
  const lstat = fs.lstat
  let created = false
  fs.lstat = async (...args) => {
    if (path.basename(args[0]) === 'file.jsonl') {
      await fs.writeFile(path.join(home, 'data/projects/a/new.jsonl'), '')
      await fs.writeFile(path.join(home, 'data/new.tmp'), '')
      created = true
    }
    return lstat(...args)
  }
  try {
    const res = await request('/__myne/list?root=claude&path=projects/a')
    assert.ok(created)
    assert.equal(res.status, 200)
    assert.deepEqual(res.json().map(e => e.name), ['file.jsonl'])
  } finally {
    fs.lstat = lstat
  }
})

test('directory replacement while collecting listing metadata fails closed', async t => {
  const { home, request } = await start(t)
  const dir = path.join(home, 'data/projects/a')
  const lstat = fs.lstat
  fs.lstat = async (...args) => {
    if (path.basename(args[0]) === 'file.jsonl') {
      await fs.rename(dir, dir + '.old')
      await fs.mkdir(dir)
    }
    return lstat(...args)
  }
  try {
    assert.equal((await request('/__myne/list?root=claude&path=projects/a')).status, 403)
  } finally {
    fs.lstat = lstat
  }
})

test('replacing a discovered root cannot redirect subsequent reads', async t => {
  const { home, request } = await start(t)
  await request('/__myne/roots')
  const root = path.join(home, '.codex')
  await fs.rename(root, root + '-old')
  await fs.mkdir(root)
  await fs.writeFile(path.join(root, 'state_5.sqlite'), 'replacement')
  assert.equal((await request('/__myne/file?root=codex&path=state_5.sqlite')).status, 403)
})

test('port 80 also accepts the browser default Host and Origin', async t => {
  const home = await fixture(t)
  const handler = createHandler({ home, port: 80, telemetry: false })
  for (const host of ['localhost', '127.0.0.1', 'localhost:80']) {
    let status = 200
    await handler({ headers: { host, origin: 'http://localhost' }, url: '/__myne/config', method: 'GET' },
      { writeHead(code) { status = code }, setHeader() {}, end() {} })
    assert.equal(status, 200)
  }
})

test('Claude, Codex and Cowork keep readable sessions when another folder denies listing', async t => {
  const dir = await fixture(t)
  const warnings = t.mock.method(console, 'warn', () => {})
  require('node:child_process').execFileSync(process.execPath, [
    path.join(path.dirname(require.resolve('typescript/package.json')), 'bin/tsc'), '--ignoreConfig', '--noCheck', '--target', 'es2022', '--module', 'commonjs',
    '--esModuleInterop', '--outDir', dir, 'src/lib/browser/parse-claude.ts',
    'src/lib/browser/parse-codex.ts', 'src/lib/browser/parse-cowork.ts',
  ])
  const { getAllSessions, getActiveSessions } = require(path.join(dir, 'browser/parse-claude'))
  const { loadAllCodexData } = require(path.join(dir, 'browser/parse-codex'))
  const { getAllCoworkSessions } = require(path.join(dir, 'browser/parse-cowork'))
  const SQL = await require('sql.js')()
  const db = new SQL.Database()
  db.run(`CREATE TABLE threads(id, rollout_path, created_at, updated_at, cwd, archived);
    INSERT INTO threads VALUES ('a', '/.codex/sessions/denied/a', 1, 2, '/a', 0),
                               ('b', '/.codex/sessions/ok/b', 1, 2, '/b', 0)`)
  const index = db.export()
  db.close()
  const directory = name => ({ name, kind: 'directory' })
  const file = name => ({ name, kind: 'file', size: 1, mtime: 1 })
  const listings = {
    projects: [directory('denied'), directory('ok')],
    'projects/ok': [file('a.jsonl'), directory('a')],
    'sessions/ok': [file('b')],
    '': [directory('ws')],
    ws: [directory('session')],
    'ws/session': [file('local_denied.json'), file('local_ok.json')],
    'ws/session/local_ok': [file('audit.jsonl')],
  }
  const original = global.fetch
  t.after(() => { global.fetch = original })
  global.fetch = async url => {
    const key = new URL(url, 'http://localhost').searchParams.get('path')
    if (url.startsWith('/__myne/list')) {
      return listings[key] ? Response.json(listings[key]) : new Response(null, { status: 403 })
    }
    if (key === 'state_5.sqlite') return new Response(index)
    if (key === 'projects/ok/a.jsonl') return Response.json({ type: 'user', message: { content: 'hello' } })
    if (key === 'sessions/ok/b') return Response.json({ type: 'compacted' })
    if (key.endsWith('/audit.jsonl')) return Response.json({ type: 'user', message: { content: 'hello' } })
    return new Response(null, { status: 404 })
  }
  const codex = await loadAllCodexData({ root: 'codex', path: [], name: '.codex' })
  assert.equal(codex.sessions.find(s => s.id === 'b').compactions, 1)
  assert.equal(codex.sessions.find(s => s.id === 'a').compactions, 0)
  const cowork = await getAllCoworkSessions({ root: 'cowork', path: [], name: 'cowork' })
  assert.deepEqual(cowork.map(s => s.id), ['local_ok'])
  assert.equal(warnings.mock.callCount(), 2)

  const claude = { root: 'claude', path: [], name: '.claude' }
  assert.deepEqual((await getAllSessions(claude, 'default')).map(s => s.id), ['a'])
  assert.deepEqual(await getActiveSessions(claude), [])
  assert.equal(warnings.mock.callCount(), 5) // also skipped projects/denied, a/subagents and sessions
  delete listings.projects
  await assert.rejects(getAllSessions(claude, 'default'), /Access denied to claude\/projects/)
})

test('Next dev rejects untrusted upgrades and sends no middleware CORS headers', { timeout: 30000 }, async t => {
  // A minimal Next app keeps dev output separate from the actual production build.
  // Stop the server before fixture() removes the folder it keeps writing to (after hooks run in order).
  let cli
  t.after(async () => {
    if (cli && cli.exitCode === null && cli.kill()) await once(cli, 'exit')
  })
  const dir = await fixture(t)
  await fs.mkdir(path.join(dir, 'bin'))
  await fs.copyFile(path.join(__dirname, 'myne.js'), path.join(dir, 'bin/myne.js'))
  await fs.mkdir(path.join(dir, 'pages'))
  await fs.writeFile(path.join(dir, 'pages/index.js'), 'export default function Page() { return null }')
  // HOME is this folder, so Turbopack won't infer a root above it; point it at the repo's node_modules.
  await fs.writeFile(path.join(dir, 'next.config.js'),
    `module.exports = { turbopack: { root: ${JSON.stringify(path.dirname(__dirname))} } }`)
  const probe = http.createServer().listen(0, '127.0.0.1')
  await once(probe, 'listening')
  const { port } = probe.address()
  await new Promise(resolve => probe.close(resolve))
  cli = require('node:child_process').spawn(process.execPath,
    ['bin/myne.js', '--dev', '--no-open', '--port', String(port)],
    { cwd: dir, env: { ...process.env, HOME: dir, NEXT_TELEMETRY_DISABLED: '1' } })
  await new Promise((resolve, reject) => {
    cli.stdout.on('data', chunk => { if (chunk.includes('Read-only.')) resolve() })
    cli.once('exit', code => reject(new Error('Next exited: ' + code)))
  })
  const origin = 'http://127.0.0.1:' + port
  const res = await fetch(origin + '/__nextjs_original-stack-frame', {
    method: 'OPTIONS', headers: { origin, 'access-control-request-headers': 'content-type' },
  })
  // Next 16's Turbopack dev server has no CORS handler here (404); webpack mode reflects Origin (200).
  assert.ok([200, 404].includes(res.status), String(res.status))
  assert.equal([...res.headers.keys()].some(h => h.startsWith('access-control-')), false)

  function upgrade(host) {
    return new Promise((resolve, reject) => {
      const req = http.get(origin + '/_next/hmr', { headers: {
        host, origin, connection: 'Upgrade', upgrade: 'websocket',
        'Sec-WebSocket-Version': '13', 'Sec-WebSocket-Key': 'dGhlIHNhbXBsZSBub25jZQ==',
      } }, res => { res.resume(); resolve(res.statusCode) })
      req.on('upgrade', (res, socket) => { socket.destroy(); resolve(res.statusCode) })
      req.on('error', reject)
    })
  }
  assert.equal(await upgrade('evil.example:' + port), 403)
  assert.equal(await upgrade('127.0.0.1:' + port), 101)
})
