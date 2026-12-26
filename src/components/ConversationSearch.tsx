'use client'

import { useCallback, useRef, useState } from 'react'
import Link from 'next/link'
import type { SessionSearchResult, SessionSearchSnippet } from '@/lib/types'
import { buildQueryRegex } from '@/lib/browser/search'

/** Minimal per-session shape this component needs to render a result row. */
export interface SearchableSession {
  id: string
  /** Row title — typically the first user message. */
  title: string
  /** Preformatted "when" label, e.g. "3 days ago". */
  timeLabel: string
}

interface Match {
  session: SearchableSession
  count: number
  snippets: SessionSearchSnippet[]
}

interface Props {
  /** Sessions to search within (already scoped to a project, source, etc.). */
  sessions: SearchableSession[]
  /** Runs the search for one session; returns null if its detail can't load. */
  search: (id: string, query: string) => Promise<SessionSearchResult | null>
  /** Link base, e.g. '/claude'. Results link to `${basePath}/sessions/${id}`. */
  basePath: string
  /** Accent for highlights and the "AI" label. */
  agent: 'claude' | 'codex'
}

/** Highlight every match of `query` in `text`, separator-insensitively. */
function highlight(text: string, query: string, markClass: string) {
  const re = buildQueryRegex(query)
  if (!re) return text
  const parts: React.ReactNode[] = []
  let last = 0
  let key = 0
  let m: RegExpExecArray | null
  re.lastIndex = 0
  while ((m = re.exec(text)) !== null) {
    if (m.index > last) parts.push(text.slice(last, m.index))
    parts.push(
      <mark key={key++} className={markClass}>
        {text.slice(m.index, m.index + m[0].length)}
      </mark>,
    )
    last = m.index + m[0].length
    if (m[0].length === 0) re.lastIndex++
  }
  parts.push(text.slice(last))
  return parts
}

export default function ConversationSearch({ sessions, search, basePath, agent }: Props) {
  const [query, setQuery] = useState('')
  const [searching, setSearching] = useState(false)
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null)
  const [results, setResults] = useState<Match[] | null>(null)
  const runToken = useRef(0)

  // Full literal class names so Tailwind's JIT scanner keeps them.
  const markClass = agent === 'claude' ? 'bg-claude/20 text-ink rounded-xs px-0.5' : 'bg-codex/20 text-ink rounded-xs px-0.5'
  const aiLabelClass = agent === 'claude' ? 'text-claude' : 'text-codex'

  const runSearch = useCallback(async () => {
    const q = query.trim()
    if (!q) return
    const token = ++runToken.current
    setSearching(true)
    setResults(null)
    setProgress({ done: 0, total: sessions.length })

    const found: Match[] = []
    for (let i = 0; i < sessions.length; i++) {
      if (runToken.current !== token) return // superseded by a newer search
      const s = sessions[i]
      const res = await search(s.id, q)
      if (res && res.count > 0) found.push({ session: s, count: res.count, snippets: res.snippets })
      if (runToken.current === token) setProgress({ done: i + 1, total: sessions.length })
    }

    if (runToken.current !== token) return
    found.sort((a, b) => b.count - a.count)
    setResults(found)
    setSearching(false)
    setProgress(null)
  }, [query, sessions, search])

  const reset = () => {
    runToken.current++ // cancel any in-flight search
    setQuery('')
    setResults(null)
    setSearching(false)
    setProgress(null)
  }

  const totalMatches = results?.reduce((n, r) => n + r.count, 0) ?? 0

  return (
    <div>
      <form
        onSubmit={e => {
          e.preventDefault()
          runSearch()
        }}
        className="flex items-center gap-2"
      >
        <div className="relative flex-1">
          <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-ink-faint" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
          <input
            type="text"
            data-search-input
            placeholder="Search what you discussed in these sessions…"
            value={query}
            onChange={e => setQuery(e.target.value)}
            className="w-full pl-9 pr-8 bg-card border border-line rounded-sm px-3 py-1.5 text-sm text-ink placeholder:text-ink-faint focus:outline-hidden focus:border-line-strong"
          />
          {(query || results) && (
            <button type="button" onClick={reset} className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-faint hover:text-ink transition-colors">✕</button>
          )}
        </div>
        <button
          type="submit"
          disabled={!query.trim() || searching}
          className="px-3 py-1.5 rounded-sm border border-line text-sm text-ink-dim hover:text-ink hover:border-line-strong transition-colors disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap"
        >
          {searching ? 'Searching…' : 'Search'}
        </button>
      </form>

      {searching && progress && (
        <p className="mt-3 text-xs text-ink-faint font-mono tabular-nums">
          Scanning {progress.done}/{progress.total} sessions…
        </p>
      )}

      {results && !searching && (
        <div className="mt-4">
          <p className="text-xs text-ink-dim mb-3">
            {results.length === 0 ? (
              <>No sessions mention <span className="font-mono text-ink">“{query.trim()}”</span>.</>
            ) : (
              <>
                <span className="font-mono tabular-nums text-ink">{results.length}</span> session{results.length === 1 ? '' : 's'} ·{' '}
                <span className="font-mono tabular-nums text-ink">{totalMatches}</span> match{totalMatches === 1 ? '' : 'es'} for{' '}
                <span className="font-mono text-ink">“{query.trim()}”</span>
              </>
            )}
          </p>

          <div className="space-y-2">
            {results.map(({ session, count, snippets }) => (
              <Link
                key={session.id}
                href={`${basePath}/sessions/${session.id}`}
                className="block card p-4 hover:border-line-strong transition-colors"
              >
                <div className="flex items-baseline justify-between gap-4">
                  <p className="text-sm text-ink truncate">{session.title || session.id}</p>
                  <span className="shrink-0 font-mono text-[11px] text-ink-faint tabular-nums">
                    {count} match{count === 1 ? '' : 'es'} · {session.timeLabel}
                  </span>
                </div>
                <div className="mt-2 space-y-1.5">
                  {snippets.map((sn, i) => (
                    <div key={i} className="flex gap-2 text-xs leading-relaxed">
                      <span className={`shrink-0 font-mono text-[10px] uppercase tracking-[0.08em] pt-0.5 ${sn.role === 'user' ? 'text-ink-faint' : aiLabelClass}`}>
                        {sn.role === 'user' ? 'You' : 'AI'}
                      </span>
                      <span className="text-ink-dim">{highlight(sn.snippet, query, markClass)}</span>
                    </div>
                  ))}
                </div>
              </Link>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
