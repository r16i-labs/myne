'use client'

import { useState, useEffect, use } from 'react'
import Link from 'next/link'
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
          <div className="inline-block w-6 h-6 border-2 border-green-500 border-t-transparent rounded-full animate-spin" />
          <p className="text-sm text-slate-500 mt-3">Loading session…</p>
        </div>
      </div>
    )
  }

  if (!detail) {
    return (
      <div className="p-8">
        <Link href="/codex/sessions" className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-300 mb-6 transition-colors">
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg>
          Sessions
        </Link>
        <p className="text-slate-500">Session not found.</p>
      </div>
    )
  }

  const { meta, entries, toolCallCounts, messageCount, userTurns, compactions, totalToolCalls } = detail

  return (
    <div className="p-8">
      <Link
        href="/codex/sessions"
        className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-300 mb-6 transition-colors"
      >
        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
        </svg>
        Sessions
      </Link>

      <div className="mb-6">
        <div className="flex items-start justify-between gap-4">
          <div className="flex-1 min-w-0">
            <h1 className="text-lg font-semibold text-slate-100 leading-snug line-clamp-3">
              {meta.title || <span className="text-slate-500 italic">Empty session</span>}
            </h1>
            <div className="flex items-center gap-3 mt-2 text-xs text-slate-500 flex-wrap">
              <span className="font-mono text-green-400/70">{projectPath(meta.cwd)}</span>
              {meta.gitBranch && (
                <span className="font-mono text-slate-600">{meta.gitBranch}</span>
              )}
              <span>{formatDateTime(new Date(meta.createdAt * 1000).toISOString())}</span>
              <span className="font-mono text-slate-700">{meta.id.slice(0, 8)}…</span>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-shrink-0 flex-wrap justify-end">
            {meta.source && (
              <span className="px-2 py-1 bg-slate-800 rounded text-xs text-slate-400">
                {sourceLabel(meta.source)}
              </span>
            )}
            {meta.cliVersion && (
              <span className="px-2 py-1 bg-slate-800 rounded text-xs text-slate-600 font-mono">
                v{meta.cliVersion}
              </span>
            )}
            <span className="text-xs px-2.5 py-1 rounded-full font-medium bg-green-900/50 text-green-300">
              {meta.model}
              {meta.reasoningEffort && (
                <span className="text-green-600 ml-1">· {meta.reasoningEffort}</span>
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
          { label: 'Duration', value: formatDuration(meta.durationMs) },
        ].map(stat => (
          <div key={stat.label} className="bg-slate-900 border border-slate-800 rounded-lg px-4 py-3">
            <p className="text-xs text-slate-600 mb-1">{stat.label}</p>
            <p className="text-lg font-bold text-slate-200 tabular-nums">{stat.value}</p>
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
                className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-green-950/40 border border-green-900/40 rounded-full text-xs text-green-300/80"
              >
                <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 9l3 3-3 3m5 0h3" />
                </svg>
                {name}{' '}
                <span className="text-green-500">{count}</span>
              </span>
            ))}
        </div>
      )}

      <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
        <div className="px-5 py-3 border-b border-slate-800 flex items-center justify-between">
          <h2 className="text-sm font-medium text-slate-400">Conversation</h2>
          <span className="text-xs text-slate-600">{entries.length} events</span>
        </div>
        <div className="p-4">
          {entries.length > 0 ? (
            <CodexConversationView entries={entries} />
          ) : (
            <p className="text-sm text-slate-600 italic text-center py-8">
              No conversation data — session JSONL may be archived or empty.
            </p>
          )}
        </div>
      </div>
    </div>
  )
}
