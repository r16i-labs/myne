#!/usr/bin/env node
const http = require('node:http')
const fs = require('node:fs')
const { readdir, realpath, lstat } = fs.promises
const path = require('node:path')
const { homedir } = require('node:os')
const { spawn } = require('node:child_process')
const { parseArgs } = require('node:util')
const { pipeline } = require('node:stream/promises')

async function discoverRoots(home) {
  const roots = new Map()
  const seen = new Set()
  async function add(folder, kind) {
    const name = path.basename(folder)
    const id = kind === 'cowork' ? 'cowork' : name.slice(1)
    try {
      const base = await realpath(folder)
      const key = `${kind}:${base}`
      if (seen.has(key)) return
      const info = await lstat(base, { bigint: true })
      if (!info.isDirectory()) return
      roots.set(id, { id, name, kind, base, info })
      seen.add(key)
    } catch { /* missing or inaccessible folder */ }
  }

  for (const name of (await readdir(home)).sort()) {
    if (/^\.claude($|[-_])/.test(name)) await add(path.join(home, name), 'claude')
    if (name === '.codex') await add(path.join(home, name), 'codex')
  }
  const support = path.join(home, 'Library', 'Application Support')
  for (const name of (await readdir(support).catch(() => [])).sort()) {
    if (!name.startsWith('Claude')) continue
    await add(path.join(support, name, 'local-agent-mode-sessions'), 'cowork')
    if (roots.has('cowork')) break
  }
  return roots
}

function allowed(kind, rel, list) {
  if (rel.startsWith('/') || /[\\\0]/.test(rel) || path.win32.isAbsolute(rel)) return false
  const parts = rel.split('/')
  if (parts.includes('..') || parts.includes('.') || (rel && parts.includes(''))) return false
  if (process.platform === 'win32' && parts.some(p => /[:. ]$|:/.test(p))) return false
  if (kind === 'cowork') return list || !!rel
  if (kind === 'claude') {
    if (parts[0] === 'projects') return list || parts.length > 1
    return list ? rel === 'sessions' : /^sessions\/[^/]+\.json$/.test(rel)
  }
  if (kind === 'codex') {
    if (rel === 'state_5.sqlite') return !list
    return ['sessions', 'archived_sessions'].includes(parts[0]) && (list || parts.length > 1)
  }
  return false
}

// The root itself may be a symlink. Check both the requested and resolved
// names so a link inside a project cannot expose other files in the root.
async function checkedPath({ base, kind }, rel, list) {
  if (!allowed(kind, rel, list)) return null
  const target = await realpath(path.join(base, rel))
  const resolved = path.relative(base, target).split(path.sep).join('/')
  if (!allowed(kind, resolved, list)) return null
  if (kind !== 'cowork' && resolved.split('/')[0] !== rel.split('/')[0]) return null
  return target
}

function sameObject(a, b) {
  return a.dev === b.dev && a.ino === b.ino
}

// Stream from the checked descriptor, never by reopening the path. On macOS
// O_NOFOLLOW_ANY (not exposed by Node) also rejects links in parent components.
async function servePath(root, rel, list, req, res, empty, json) {
  const target = await checkedPath(root, rel, list)
  if (!target) return empty(403)
  const before = await lstat(target, { bigint: true })
  if (before.isSymbolicLink()) return empty(403)
  if (list ? !before.isDirectory() : !before.isFile()) return empty(404)

  const { O_NOFOLLOW, O_NONBLOCK, O_DIRECTORY } = fs.constants
  const noLinks = process.platform === 'darwin' ? 0x20000000 : O_NOFOLLOW
  const handle = await fs.promises.open(target, noLinks | O_NONBLOCK | (list ? O_DIRECTORY : 0))
  try {
    const opened = await handle.stat({ bigint: true })
    async function stillValid() {
      return sameObject(root.info, await lstat(root.base, { bigint: true })) &&
        sameObject(opened, await lstat(target, { bigint: true })) &&
        await realpath(target) === target
    }
    if (!sameObject(before, opened) || !await stillValid()) return empty(403)
    if (process.platform === 'linux' && await realpath('/proc/self/fd/' + handle.fd) !== target) return empty(403)
    if (list) {
      // Node has no portable readdir(fd). Pin via procfs where available.
      // Else check again after collecting all metadata, before releasing it.
      const pinned = process.platform === 'linux'
      const folder = pinned ? '/proc/self/fd/' + handle.fd : target
      const parents = []
      if (!pinned) {
        // Check directory identities. Adding a file changes ctime even on a valid path.
        for (let dir = target; ; dir = path.dirname(dir)) {
          const info = await lstat(dir, { bigint: true })
          if (!info.isDirectory()) return empty(403)
          parents.push({ dir, info })
          if (!path.relative(root.base, dir)) break
        }
        if (!await stillValid()) return empty(403)
      }
      const rows = await listing(folder, root.kind, rel)
      for (const { dir, info } of parents) {
        if (!sameObject(info, await lstat(dir, { bigint: true }))) return empty(403)
      }
      if (!await stillValid()) return empty(403)
      return json(rows)
    }
    res.setHeader('Content-Type', 'application/octet-stream')
    if (req.method === 'HEAD') return res.end()
    await pipeline(handle.createReadStream(), res)
  } finally {
    await handle.close()
  }
}

async function listing(folder, kind, rel) {
  const entries = await readdir(folder, { withFileTypes: true })
  const rows = await Promise.all(entries.map(async entry => {
    const directory = entry.isDirectory()
    if (!directory && !entry.isFile()) return
    if (!allowed(kind, rel ? rel + '/' + entry.name : entry.name, directory)) return
    const info = await fs.promises.lstat(path.join(folder, entry.name)).catch(() => null)
    if (!info || info.isSymbolicLink()) return
    return { name: entry.name, kind: directory ? 'directory' : 'file', size: info.size, mtime: info.mtimeMs }
  }))
  return rows.filter(Boolean)
}

function validHost(host, port) {
  return host === 'localhost:' + port || host === '127.0.0.1:' + port ||
    (port === 80 && (host === 'localhost' || host === '127.0.0.1'))
}

// Next installs its own upgrade listener after the first page request. Gate
// dispatch itself so a rejected socket never reaches that listener.
class LocalServer extends http.Server {
  emit(event, ...args) {
    if (event === 'upgrade' && !validHost(args[0].headers.host, this.address().port)) {
      args[1].end('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n')
      return true
    }
    return super.emit(event, ...args)
  }
}

// Next's hot reloader reflects Origin on development middleware responses.
class LocalResponse extends http.ServerResponse {
  writeHead(status, ...args) {
    const index = typeof args[0] === 'string' ? 1 : 0
    const headers = args[index]
    const cors = name => /^access-control-/i.test(name)
    for (const name of this.getHeaderNames()) {
      if (cors(name)) this.removeHeader(name)
    }
    if (Array.isArray(headers)) {
      args[index] = headers.filter((_, i) => !cors(headers[i - i % 2]))
    } else if (headers) {
      args[index] = Object.fromEntries(Object.entries(headers).filter(([name]) => !cors(name)))
    }
    return super.writeHead(status, ...args)
  }
}

function createHandler({ port, home, telemetry, next }) {
  let roots
  return async (req, res) => {
    function empty(status) {
      res.writeHead(status)
      res.end()
    }
    function json(data) {
      res.setHeader('Content-Type', 'application/json')
      res.end(JSON.stringify(data))
    }

    try {
      const { host, origin } = req.headers
      if (!validHost(host, port)) return empty(403)
      const { pathname, searchParams } = new URL(req.url, 'http://' + host)
      if (!pathname.startsWith('/__myne/')) return await next(req, res)

      res.setHeader('Cache-Control', 'no-store')
      if ((origin !== undefined && (!origin.startsWith('http://') || !validHost(origin.slice(7), port))) ||
          req.headers['sec-fetch-site'] === 'cross-site') return empty(403)
      if (!['GET', 'HEAD'].includes(req.method)) return empty(405)
      if (pathname === '/__myne/config') return json({ telemetry })
      if (pathname === '/__myne/roots') {
        roots = await discoverRoots(home)
        return json({ roots: Array.from(roots.values(), ({ id, name, kind }) => ({ id, name, kind })) })
      }

      const list = pathname === '/__myne/list'
      if (!list && pathname !== '/__myne/file') return empty(404)
      roots ??= await discoverRoots(home)
      const root = roots.get(searchParams.get('root'))
      if (!root) return empty(404)
      const rel = searchParams.get('path') ?? ''
      return await servePath(root, rel, list, req, res, empty, json)
    } catch (error) {
      if (res.headersSent || res.destroyed) return res.destroy()
      if (['ENOENT', 'ENOTDIR'].includes(error.code)) return empty(404)
      if (['EACCES', 'EPERM', 'ELOOP', 'EMLINK'].includes(error.code)) return empty(403)
      empty(500)
    }
  }
}

function openBrowser(url) {
  const [command, ...args] = process.platform === 'win32' ? ['cmd', '/c', 'start', '', url]
    : [process.platform === 'darwin' ? 'open' : 'xdg-open', url]
  const child = spawn(command, args, { detached: true, stdio: 'ignore' })
  child.on('error', () => {})
  child.unref()
}

async function main() {
  const { values } = parseArgs({ options: {
    port: { type: 'string' }, dev: { type: 'boolean' }, 'no-open': { type: 'boolean' },
  } })
  const port = Number(values.port ?? process.env.PORT ?? 6963)
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Invalid port')
  const hostname = '127.0.0.1'
  const url = 'http://localhost:' + port
  const home = homedir()
  const telemetry = !/^(0|off|false)$/i.test(process.env.MYNE_TELEMETRY) && process.env.DO_NOT_TRACK !== '1'
  const app = require('next')({ dev: !!values.dev, dir: path.resolve(__dirname, '..'), hostname, port })
  const server = new LocalServer({ ServerResponse: LocalResponse }, createHandler({ port, home, telemetry, next: app.getRequestHandler() }))
  server.on('error', error => {
    console.error(error.code === 'EADDRINUSE'
      ? `Port ${port} is in use. Myne may already be running at ${url}, or start it on another port with --port.`
      : error.message)
    process.exit(1)
  })
  await app.prepare()
  const roots = await discoverRoots(home)
  server.listen(port, hostname, () => {
    const folders = Array.from(roots.values(), r => r.kind === 'cowork' ? 'Cowork' : '~/' + r.name)
    console.log(`Myne at ${url}\nFolders: ${folders.join(', ') || 'none found'}`)
    console.log(`Usage telemetry: ${telemetry ? 'on' : 'off'}. Disable with MYNE_TELEMETRY=0 or DO_NOT_TRACK=1.`)
    console.log('Read-only. Press Ctrl+C to stop.')
    if (!values['no-open']) openBrowser(url)
  })
}

module.exports = { checkedPath, createHandler }
if (require.main === module) main().catch(error => {
  console.error(error.message)
  process.exit(1)
})
