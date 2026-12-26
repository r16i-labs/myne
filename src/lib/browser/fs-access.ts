const DB_NAME = 'myne-fs-v1'
const DB_VERSION = 1
const STORE = 'handles'

export type AgentKey = 'claude' | 'codex' | 'cowork'

function openIDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION)
    req.onupgradeneeded = () => req.result.createObjectStore(STORE)
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

// ── Session summary cache ─────────────────────────────────────────────
// One record per data folder, using the original store name.

const SESSIONS_PREFIX = 'claude:sessions:'

export async function loadSessionCache(folderId: string): Promise<unknown> {
  const db = await openIDB()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readonly')
    const req = tx.objectStore(STORE).get(SESSIONS_PREFIX + folderId)
    req.onsuccess = () => { db.close(); resolve(req.result ?? null) }
    req.onerror = () => { db.close(); reject(req.error) }
    tx.onabort = () => { db.close(); reject(tx.error) }
  })
}

export async function saveSessionCache(folderId: string, record: unknown): Promise<void> {
  const db = await openIDB()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite')
    tx.objectStore(STORE).put(record, SESSIONS_PREFIX + folderId)
    tx.oncomplete = () => { db.close(); resolve() }
    tx.onerror = () => { db.close(); reject(tx.error) }
    tx.onabort = () => { db.close(); reject(tx.error) } // e.g. out of space
  })
}

// Keep only summaries seen in this scan. An unreadable file is retried next time.
export async function sessionCache<T>(folderId: string, version: number) {
  type Cached = { size: number; mtime: number; meta: T }
  const stored = await loadSessionCache(folderId).catch(() => null) as
    { v: number; files: Record<string, Cached> } | null
  const old = stored?.v === version ? stored.files : {}
  const files: Record<string, Cached> = {}
  return {
    async read(path: string, file: Pick<Entry, 'size' | 'mtime'>, parse: () => Promise<T | undefined>) {
      const { size, mtime } = file
      let entry = old[path]
      if (!entry || entry.size !== size || entry.mtime !== mtime) {
        const meta = await parse()
        if (meta === undefined) return
        entry = { size, mtime, meta }
      }
      files[path] = entry
      return entry.meta
    },
    save: () => saveSessionCache(folderId, { v: version, files }).catch(() => {}),
  }
}

export interface Dir {
  root: string
  path: string[]
  name: string
}

export interface Entry {
  name: string
  kind: 'file' | 'directory'
  size: number
  mtime: number
}

export function getSubDir(dir: Dir, ...segments: string[]): Dir {
  return { root: dir.root, path: [...dir.path, ...segments], name: segments.at(-1) ?? dir.name }
}

function endpoint(action: 'file' | 'list', dir: Dir, segments: string[] = []) {
  const query = new URLSearchParams({ root: dir.root, path: [...dir.path, ...segments].join('/') })
  return `/__myne/${action}?${query}`
}

export async function readTextFile(dir: Dir, ...segments: string[]): Promise<string | null> {
  try {
    const response = await fetch(endpoint('file', dir, segments))
    return response.ok ? await response.text() : null
  } catch { return null }
}

export async function readBinaryFile(dir: Dir, ...segments: string[]): Promise<ArrayBuffer | null> {
  try {
    const response = await fetch(endpoint('file', dir, segments))
    return response.ok ? await response.arrayBuffer() : null
  } catch { return null }
}

export async function listEntries(dir: Dir): Promise<Entry[]> {
  const response = await fetch(endpoint('list', dir))
  if (response.status === 404) return []
  if (response.status === 403) throw new Error(`Access denied to ${[dir.root, ...dir.path].join('/')}. Check permissions and links outside the data folder.`)
  if (!response.ok) throw new Error(`Could not list ${dir.name}`)
  return response.json()
}

// Only for optional subfolders. A failed root listing should still reach the dashboard.
export function skipUnreadableFolder(error: unknown): never[] {
  console.warn('Partial session data. Skipping an unreadable folder.', error)
  return []
}

export async function listFiles(dir: Dir, ext?: string): Promise<string[]> {
  return (await listEntries(dir)).filter(e => e.kind === 'file' && (!ext || e.name.endsWith(ext))).map(e => e.name)
}

export async function listDirs(dir: Dir): Promise<string[]> {
  return (await listEntries(dir)).filter(e => e.kind === 'directory' && !e.name.startsWith('.')).map(e => e.name)
}

/**
 * Convert an absolute path stored in SQLite (e.g. /Users/ravi/.codex/sessions/foo.jsonl)
 * to path segments relative to the root (e.g. ['sessions', 'foo.jsonl']).
 * Uses the root's name (e.g. '.codex') as the split marker.
 */
export function absToRelSegments(absPath: string, rootName: string): string[] | null {
  const marker = `/${rootName}/`
  const idx = absPath.indexOf(marker)
  if (idx === -1) return null
  return absPath.slice(idx + marker.length).split('/').filter(Boolean)
}
