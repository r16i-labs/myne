'use client'

import { useState, useEffect, use } from 'react'
import Link from 'next/link'
import { OriginBadge } from '@/components/Automations'
import { useData } from '@/contexts/DataContext'
import { formatNumber, formatDateTime, formatDuration } from '@/lib/utils'
import CodexConversationView from '@/components/CodexConversationView'
import type { CodexSessionDetail } from '@/lib/types'

interface Props {
  params: Promise<{ id: string }>
}

function projectPath(cwd: string): string {
  return cwd.replace(/^\/Users\/[^/]+\//, '~/')
}

function sourceLabel(source: string): string {
  if (source === 'vscode') return 'VS Code'
  if (source === 'desktop') return 'Desktop'
  return source
}

export default function CodexSessionDetailPage({ params }: Props) {
  const { id } = use(params)
  const { loadCodexSessionDetail } = useData()
  const [detail, setDetail] = useState<CodexSessionDetail | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    setLoading(true)
    loadCodexSessionDetail(id).then(d => {
      setDetail(d)
      setLoading(false)
    })
  }, [id, loadCodexSessionDetail])

  if (loading) {
    return (
      <div className="p-8 flex items-center justify-center min-h-64">
        <div className="text-center">
          <div className="inline-block w-5 h-5 border border-codex border-t-transparent rounded-full animate-spin" />
          <p className="microlabel mt-4">Loading session…</p>
        </div>
      </div>
    )
  }

  if (!detail) {
    return (
      <div className="p-8">
        <Link href="/codex/sessions" className="inline-flex items-center gap-1.5 text-sm text-ink-dim hover:text-ink mb-6 transition-colors">
          <svg className="w-4 h-4 text-ink-faint" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" /></svg>
          Sessions
        </Link>
        <p className="text-sm text-ink-dim">Session not found.</p>
      </div>
    )
  }

  const { meta, entries, toolCallCounts, messageCount, userTurns, compactions, totalToolCalls } = detail

  return (
    <div className="p-8">
      <Link
        href="/codex/sessions"
        className="inline-flex items-center gap-1.5 text-sm text-ink-dim hover:text-ink mb-6 transition-colors"
      >
        <svg className="w-4 h-4 text-ink-faint" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
        </svg>
        Sessions
      </Link>

      <div className="mb-6">
        <div className="flex items-start justify-between gap-4">
          <div className="flex-1 min-w-0">
            <h1 className="font-display text-2xl text-ink leading-snug line-clamp-3">
              {meta.title || <span className="text-ink-faint italic">Empty session</span>}
            </h1>
            <div className="flex items-center gap-3 mt-2 text-xs text-ink-faint flex-wrap">
              <OriginBadge origin={meta.origin} />
              <span className="font-mono text-codex">{projectPath(meta.cwd)}</span>
              {meta.gitBranch && (
                <span className="font-mono text-ink-faint">{meta.gitBranch}</span>
              )}
              <span className="font-mono tabular-nums">{formatDateTime(new Date(meta.createdAt * 1000).toISOString())}</span>
              <span className="font-mono">{meta.id.slice(0, 8)}…</span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 flex-wrap justify-end">
            {meta.source && (
              <span className="font-mono text-[11px] px-1.5 py-0.5 rounded-sm border bg-overlay text-ink-faint border-line">
                {sourceLabel(meta.source)}
              </span>
            )}
            {meta.cliVersion && (
              <span className="font-mono text-[11px] px-1.5 py-0.5 rounded-sm border bg-overlay text-ink-faint border-line tabular-nums">
                v{meta.cliVersion}
              </span>
            )}
            <span className="font-mono text-[11px] px-1.5 py-0.5 rounded-sm border bg-codex/10 text-codex border-codex/25">
              {meta.model}
              {meta.reasoningEffort && (
                <span className="text-codex/70 ml-1">· {meta.reasoningEffort}</span>
              )}
            </span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-6 gap-3 mb-8">
        {[
          { label: 'User turns', value: userTurns },
          { label: 'All messages', value: messageCount },
          { label: 'Tokens', value: formatNumber(meta.tokensUsed) },
          { label: 'Tool calls', value: totalToolCalls },
          { label: 'Compactions', value: compactions },
          { label: 'Agent time', value: formatDuration(meta.activeMs), sub: `open ${formatDuration(meta.durationMs)}` },
        ].map((stat: { label: string; value: string | number; sub?: string }) => (
          <div key={stat.label} className="card px-4 py-3">
            <p className="microlabel">{stat.label}</p>
            <p className="mt-2 font-mono text-lg text-ink tabular-nums leading-none">{stat.value}</p>
            {stat.sub && <p className="mt-1 text-[11px] text-ink-faint font-mono tabular-nums">{stat.sub}</p>}
          </div>
        ))}
      </div>

      {Object.keys(toolCallCounts).length > 0 && (
        <div className="mb-6 flex flex-wrap gap-2">
          {Object.entries(toolCallCounts)
            .sort((a, b) => b[1] - a[1])
            .map(([name, count]) => (
              <span
                key={name}
                className="inline-flex items-center gap-1.5 font-mono text-[11px] px-1.5 py-0.5 rounded-sm border bg-overlay text-ink-dim border-line"
              >
                {name}{' '}
                <span className="text-codex tabular-nums">{count}</span>
              </span>
            ))}
        </div>
      )}

      <div className="card overflow-hidden">
        <div className="px-5 py-3.5 border-b border-line flex items-center justify-between">
          <h2 className="microlabel">Conversation</h2>
          <span className="text-xs text-ink-faint font-mono tabular-nums">{entries.length} events</span>
        </div>
        <div className="p-4">
          {entries.length > 0 ? (
            <CodexConversationView entries={entries} />
          ) : (
            <p className="text-sm text-ink-dim italic text-center py-8">
              No conversation data — session JSONL may be archived or empty.
            </p>
          )}
        </div>
      </div>
    </div>
  )
}
