'use client'

import { useState, useMemo, useCallback, useEffect, useRef } from 'react'
import { useData } from '@/contexts/DataContext'
import { searchSessionEntries } from '@/lib/browser/parse-claude'
import SessionsTable, { appLabel } from '@/components/SessionsTable'
import { projectDisplayName } from '@/lib/utils'
import type { SessionMeta } from '@/lib/types'

type SourceFilter = 'all' | 'code' | 'cowork'

/** A dropdown whose empty value means "everything"; lights up when narrowed. */
function FilterSelect({ allLabel, options, value, onChange }: {
  allLabel: string
  options: string[]
  value: string
  onChange: (value: string) => void
}) {
  return (
    <div className="relative">
      <select
        aria-label={allLabel}
        value={value}
        onChange={e => {
          onChange(e.target.value)
          e.target.blur() // hand the keyboard back to the list (j/k)
        }}
        className={`appearance-none max-w-56 truncate bg-card border rounded-sm pl-3 pr-8 py-1.5 text-sm cursor-pointer hover:border-line-strong focus:outline-hidden focus:border-line-strong transition-colors ${
          value ? 'border-claude/40 text-claude' : 'border-line text-ink-dim'
        }`}
      >
        <option value="">{allLabel}</option>
        {options.map(o => <option key={o} value={o}>{o}</option>)}
      </select>
      <svg className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 w-3 h-3 text-ink-faint" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
      </svg>
    </div>
  )
}

const unique = (values: string[]) => Array.from(new Set(values.filter(Boolean))).sort((a, b) => a.localeCompare(b))

export default function ClaudeSessionsPage() {
  const { claudeView, cowork, loadClaudeSessionDetail } = useData()
  const [search, setSearch] = useState('')
  const [sourceFilter, setSourceFilter] = useState<SourceFilter>('all')
  const [pickedProject, setProject] = useState('')
  const [pickedApp, setApp] = useState('')

  const all = claudeView?.sessions
  const projects = useMemo(() => unique((all ?? []).map(s => projectDisplayName(s.projectPath))), [all])
  const apps = useMemo(() => unique((all ?? []).map(s => appLabel(s.entrypoint))), [all])
  // Switching source or automations can remove the picked option
  const project = projects.includes(pickedProject) ? pickedProject : ''
  const app = apps.includes(pickedApp) ? pickedApp : ''

  const inScope = useMemo(() => (all ?? []).filter(s =>
    (sourceFilter === 'all' || s.source === sourceFilter) &&
    (!project || projectDisplayName(s.projectPath) === project) &&
    (!app || appLabel(s.entrypoint) === app)
  ), [all, sourceFilter, project, app])

  // Search inside conversations: reads each transcript, so it runs on Enter
  const [scan, setScan] = useState<{ hits: Set<string>; done: number; total: number } | null>(null)
  const scanId = useRef(0)
  useEffect(() => () => { scanId.current++ }, [])

  // Anything that changes what's being searched drops the current scan
  useEffect(() => {
    scanId.current++
    setScan(null)
  }, [search, inScope])

  async function scanConversations() {
    const q = search.trim()
    if (!q) return
    const id = ++scanId.current
    const list = inScope.flatMap(s => [s, ...(s.subagents ?? [])])
    const hits = new Set<string>()
    setScan({ hits, done: 0, total: list.length })
    for (let i = 0; i < list.length; i++) {
      const detail = await loadClaudeSessionDetail(list[i].id).catch(() => null)
      if (scanId.current !== id) return
      if (detail && searchSessionEntries(detail.entries, q, 0).count > 0) hits.add(list[i].id)
      setScan({ hits: new Set(hits), done: i + 1, total: list.length })
    }
  }

  const hits = scan?.hits
  const matches = useCallback((s: SessionMeta) => {
    const q = search.trim().toLowerCase()
    return s.firstUserMessage.toLowerCase().includes(q) || s.id.toLowerCase().includes(q) || !!hits?.has(s.id)
  }, [search, hits])

  const sessions = useMemo(() => {
    if (!search.trim()) return inScope
    const q = search.trim().toLowerCase()
    return inScope.filter(s =>
      matches(s) ||
      s.projectPath.toLowerCase().includes(q) ||
      s.subagents?.some(matches)
    )
  }, [inScope, search, matches])

  const hasCowork = !!cowork.handle

  return (
    <div className="p-8">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="font-display text-3xl text-ink">Sessions</h1>
          <p className="text-sm text-ink-dim mt-1">
            <span className="font-mono tabular-nums">{sessions.length}</span> sessions{sessions.length !== all?.length ? ' (filtered)' : ' across all projects'}
          </p>
        </div>
      </div>

      <form
        onSubmit={e => { e.preventDefault(); scanConversations() }}
        className="mb-6 flex items-center gap-3 flex-wrap"
      >
        <div className="flex-1 min-w-72 flex items-center gap-2 pl-3 pr-1.5 bg-card border border-line rounded-sm focus-within:border-line-strong transition-colors">
          <svg className="shrink-0 w-4 h-4 text-ink-faint" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
          <input
            type="text"
            data-search-input
            placeholder="Search sessions..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="flex-1 min-w-0 bg-transparent py-1.5 text-sm text-ink placeholder:text-ink-faint focus:outline-hidden"
          />
          {search.trim() && (!scan || scan.done === scan.total) && (
            <button
              type="submit"
              className="shrink-0 px-2 py-0.5 rounded-sm border border-line bg-overlay text-xs text-ink-dim hover:text-ink hover:border-line-strong transition-colors whitespace-nowrap"
            >
              Search inside conversations <span className="font-mono text-ink-faint">↵</span>
            </button>
          )}
          {search && (
            <button type="button" aria-label="Clear search" onClick={() => setSearch('')} className="shrink-0 px-1.5 text-ink-faint hover:text-ink transition-colors">✕</button>
          )}
        </div>
        <FilterSelect allLabel="All projects" options={projects} value={project} onChange={setProject} />
        {apps.length > 1 && <FilterSelect allLabel="All apps" options={apps} value={app} onChange={setApp} />}
        {hasCowork && (
          <div className="flex border border-line rounded-sm overflow-hidden">
            {(['all', 'code', 'cowork'] as const).map((f, i) => (
              <button
                key={f}
                type="button"
                onClick={() => setSourceFilter(f)}
                className={`px-3 py-1.5 font-mono text-[11px] uppercase tracking-[0.1em] transition-colors ${i > 0 ? 'border-l border-line' : ''} ${
                  sourceFilter === f ? 'bg-overlay text-claude' : 'text-ink-faint hover:text-ink-dim hover:bg-overlay/50'
                }`}
              >
                {f === 'all' ? 'All' : f === 'code' ? 'Code' : 'Cowork'}
              </button>
            ))}
          </div>
        )}
        {scan && (
          <p className="w-full text-xs text-ink-faint font-mono tabular-nums" role="status">
            {scan.done < scan.total
              ? `Searching ${scan.done}/${scan.total} conversations…`
              : `Searched ${scan.total} conversations`}
            {claudeView?.hiddenAutomations && ` · not searching ${claudeView.hiddenAutomations.runs} hidden automated runs`}
          </p>
        )}
      </form>

      <div className="card overflow-hidden">
        <SessionsTable sessions={sessions} showProject={true} basePath="/claude" keyboardNav revealSubagent={search.trim() ? matches : undefined} />
      </div>
    </div>
  )
}
