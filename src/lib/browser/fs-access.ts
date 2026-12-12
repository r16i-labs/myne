/**
 * File System Access API utilities + IndexedDB handle persistence.
 * All functions are browser-only (no SSR).
 */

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

export async function saveHandle(key: AgentKey, handle: FileSystemDirectoryHandle): Promise<void> {
  const db = await openIDB()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite')
    tx.objectStore(STORE).put(handle, key)
    tx.oncomplete = () => { db.close(); resolve() }
    tx.onerror = () => { db.close(); reject(tx.error) }
  })
}

export async function loadHandle(key: AgentKey): Promise<FileSystemDirectoryHandle | null> {
  const db = await openIDB()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readonly')
    const req = tx.objectStore(STORE).get(key)
    req.onsuccess = () => { db.close(); resolve((req.result as FileSystemDirectoryHandle) ?? null) }
    req.onerror = () => { db.close(); reject(req.error) }
  })
}

export async function removeHandle(key: AgentKey): Promise<void> {
  const db = await openIDB()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite')
    tx.objectStore(STORE).delete(key)
    tx.oncomplete = () => { db.close(); resolve() }
    tx.onerror = () => { db.close(); reject(tx.error) }
  })
}

// ── Extra Claude folders (multiple ~/.claude-* subscriptions) ────────────────
// The whole list — handles included — is structured-cloneable, so it lives under
// one IndexedDB key alongside the single-handle entries above.

export interface StoredProfile {
  id: string
  name: string
  handle: FileSystemDirectoryHandle
}

const EXTRA_KEY = 'claude:extra'

export async function saveClaudeExtras(profiles: StoredProfile[]): Promise<void> {
  const db = await openIDB()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite')
    tx.objectStore(STORE).put(profiles, EXTRA_KEY)
    tx.oncomplete = () => { db.close(); resolve() }
    tx.onerror = () => { db.close(); reject(tx.error) }
  })
}

export async function loadClaudeExtras(): Promise<StoredProfile[]> {
  const db = await openIDB()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readonly')
    const req = tx.objectStore(STORE).get(EXTRA_KEY)
    req.onsuccess = () => { db.close(); resolve((req.result as StoredProfile[]) ?? []) }
    req.onerror = () => { db.close(); reject(req.error) }
  })
}

// ── Claude session summary cache ─────────────────────────────────────────────
// One record per Claude folder, in the same store as the handles.

const SESSIONS_PREFIX = 'claude:sessions:'

// A load that is still running when its cache is deleted must not write the
// record back. Removed profile ids are random and never reused, so they stay
// blocked. Deleting everything bumps the generation instead, because the main
// folder's id is used again after a reconnect.
const removedFolders = new Set<string>()
let cacheGen = 0

export function sessionCacheGen(): number {
  return cacheGen
}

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

/** Saves the record unless the folder's cache was deleted after `gen` was read. */
export async function saveSessionCache(folderId: string, record: unknown, gen: number): Promise<void> {
  const db = await openIDB()
  // Checked right before the write: a delete issued after this runs after the put.
  if (removedFolders.has(folderId) || gen !== cacheGen) { db.close(); return }
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite')
    tx.objectStore(STORE).put(record, SESSIONS_PREFIX + folderId)
    tx.oncomplete = () => { db.close(); resolve() }
    tx.onerror = () => { db.close(); reject(tx.error) }
    tx.onabort = () => { db.close(); reject(tx.error) } // e.g. out of space
  })
}

/** Delete one folder's cached summaries, or every folder's when no id is given. */
export async function removeSessionCache(folderId?: string): Promise<void> {
  if (folderId === undefined) cacheGen++
  else removedFolders.add(folderId)
  const db = await openIDB()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite')
    tx.objectStore(STORE).delete(
      folderId === undefined
        ? IDBKeyRange.bound(SESSIONS_PREFIX, SESSIONS_PREFIX + '\uffff')
        : SESSIONS_PREFIX + folderId
    )
    tx.oncomplete = () => { db.close(); resolve() }
    tx.onerror = () => { db.close(); reject(tx.error) }
    tx.onabort = () => { db.close(); reject(tx.error) }
  })
}

export async function verifyPermission(handle: FileSystemDirectoryHandle): Promise<boolean> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const opts = { mode: 'read' as any }
  if ((await handle.queryPermission(opts)) === 'granted') return true
  if ((await handle.requestPermission(opts)) === 'granted') return true
  return false
}

/** Navigate a directory handle by path segments and read file as text. */
export async function readTextFile(
  rootHandle: FileSystemDirectoryHandle,
  ...pathSegments: string[]
): Promise<string | null> {
  try {
    let dir: FileSystemDirectoryHandle = rootHandle
    for (let i = 0; i < pathSegments.length - 1; i++) {
      dir = await dir.getDirectoryHandle(pathSegments[i])
    }
    const fh = await dir.getFileHandle(pathSegments[pathSegments.length - 1])
    return (await fh.getFile()).text()
  } catch {
    return null
  }
}

/** Navigate a directory handle by path segments and read file as ArrayBuffer. */
export async function readBinaryFile(
  rootHandle: FileSystemDirectoryHandle,
  ...pathSegments: string[]
): Promise<ArrayBuffer | null> {
  try {
    let dir: FileSystemDirectoryHandle = rootHandle
    for (let i = 0; i < pathSegments.length - 1; i++) {
      dir = await dir.getDirectoryHandle(pathSegments[i])
    }
    const fh = await dir.getFileHandle(pathSegments[pathSegments.length - 1])
    return (await fh.getFile()).arrayBuffer()
  } catch {
    return null
  }
}

/** Get a subdirectory handle; returns null if not found. */
export async function getSubDir(
  handle: FileSystemDirectoryHandle,
  ...segments: string[]
): Promise<FileSystemDirectoryHandle | null> {
  try {
    let cur = handle
    for (const seg of segments) cur = await cur.getDirectoryHandle(seg)
    return cur
  } catch {
    return null
  }
}

/** List names of files (optionally filtered by extension) inside a directory handle. */
export async function listFiles(
  handle: FileSystemDirectoryHandle,
  ext?: string
): Promise<string[]> {
  const names: string[] = []
  for await (const [name, entry] of handle.entries()) {
    if (entry.kind === 'file' && (!ext || name.endsWith(ext))) names.push(name)
  }
  return names
}

/** List names of subdirectories inside a directory handle. */
export async function listDirs(handle: FileSystemDirectoryHandle): Promise<string[]> {
  const names: string[] = []
  for await (const [name, entry] of handle.entries()) {
    if (entry.kind === 'directory' && !name.startsWith('.')) names.push(name)
  }
  return names
}

/**
 * Convert an absolute path stored in SQLite (e.g. /Users/ravi/.codex/sessions/foo.jsonl)
 * to path segments relative to the root handle (e.g. ['sessions', 'foo.jsonl']).
 * Uses the handle's name (e.g. '.codex') as the split marker.
 */
export function absToRelSegments(absPath: string, rootName: string): string[] | null {
  const marker = `/${rootName}/`
  const idx = absPath.indexOf(marker)
  if (idx === -1) return null
  return absPath.slice(idx + marker.length).split('/').filter(Boolean)
}

export function isFSAccessSupported(): boolean {
  return typeof window !== 'undefined' && 'showDirectoryPicker' in window
}
