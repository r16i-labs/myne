'use client'

import { useState, useEffect, use } from 'react'
import { useData } from '@/contexts/DataContext'
import { formatNumber, formatDateTime, formatDuration, shortModelName, modelBadgeClass, appBadgeClass, projectDisplayName } from '@/lib/utils'
import ConversationView from '@/components/ConversationView'
import Link from 'next/link'
import { OriginBadge } from '@/components/Automations'
import type { SessionDetail } from '@/lib/types'

interface Props {
  params: Promise<{ id: string }>
}

export default function ClaudeSessionDetailPage({ params }: Props) {
  const { id } = use(params)
  const { loadClaudeSessionDetail, claudeExtra, cowork } = useData()
  // The layout waits for the primary folder only; this session may be in another
  const sourcesLoading = cowork.loading || claudeExtra.some(p => p.loading)
  const [detail, setDetail] = useState<SessionDetail | null>(null)
  const [loading, setLoading] = useState(true)
  const [printing, setPrinting] = useState(false)

  useEffect(() => {
    setLoading(true)
    loadClaudeSessionDetail(id).then(d => {
      if (!d && sourcesLoading) return // keep the spinner; this re-runs once they load
      setDetail(d)
      setLoading(false)
    }).catch(() => setLoading(false))
  }, [id, loadClaudeSessionDetail, sourcesLoading])

  // Expand everything, let the DOM paint, then open the print dialog.
  useEffect(() => {
    if (!printing) return
    const reset = () => setPrinting(false)
    window.addEventListener('afterprint', reset)
    const raf = requestAnimationFrame(() => requestAnimationFrame(() => window.print()))
    return () => {
      window.removeEventListener('afterprint', reset)
      cancelAnimationFrame(raf)
    }
  }, [printing])

  if (loading) {
    return (
      <div className="p-8 flex items-center justify-center min-h-64">
        <div className="text-center">
          <div className="inline-block w-5 h-5 border border-claude border-t-transparent rounded-full animate-spin" />
          <p className="microlabel mt-4">Loading session…</p>
        </div>
      </div>
    )
  }

  if (!detail) {
    return (
      <div className="p-8">
        <Link href="/claude/sessions" className="inline-flex items-center gap-1.5 text-sm text-ink-dim hover:text-ink mb-6 transition-colors">
          <svg className="w-4 h-4 text-ink-faint" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M15 19l-7-7 7-7" /></svg>
          Sessions
        </Link>
        <p className="text-sm text-ink-dim">Session not found.</p>
      </div>
    )
  }

  const { meta, entries } = detail
  const totalTokens = meta.inputTokens + meta.outputTokens

  return (
    <div id="print-root" className="p-8">
      <div className="flex items-center justify-between mb-6 no-print">
        <Link href="/claude/sessions" className="inline-flex items-center gap-1.5 text-sm text-ink-dim hover:text-ink transition-colors">
          <svg className="w-4 h-4 text-ink-faint" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M15 19l-7-7 7-7" /></svg>
          Sessions
        </Link>
        <button
          onClick={() => setPrinting(true)}
          disabled={printing}
          className="inline-flex items-center gap-1.5 text-sm border border-line-strong bg-overlay hover:border-ink-faint px-3 py-1.5 rounded-sm text-ink-dim disabled:opacity-50 transition-colors"
        >
          <svg className="w-4 h-4 text-ink-faint" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" /></svg>
          {printing ? 'Preparing…' : 'Save as PDF'}
        </button>
      </div>

      <div className="mb-6">
        <div className="flex items-start justify-between gap-4">
          <div className="flex-1 min-w-0">
            <h1 className="font-display text-2xl text-ink leading-snug">
              {meta.firstUserMessage || <span className="text-ink-faint italic">Empty session</span>}
            </h1>
            <div className="flex items-center gap-3 mt-2 text-xs text-ink-faint font-mono flex-wrap">
              <OriginBadge origin={meta.isSubagent ? 'subagent' : meta.origin} />
              <span className="text-claude">{projectDisplayName(meta.projectPath)}</span>
              {meta.gitBranch && <span>{meta.gitBranch}</span>}
              <span className="tabular-nums">{formatDateTime(meta.startTime)}</span>
              <span>{meta.id.slice(0, 8)}…</span>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0 flex-wrap justify-end">
            {meta.entrypoint && (
              <span className={`font-mono text-[11px] px-1.5 py-0.5 rounded-sm border ${appBadgeClass(meta.entrypoint)}`}>
                {meta.entrypoint === 'claude-desktop' ? 'Desktop' : meta.entrypoint}
              </span>
            )}
            {(meta.models.length > 0 ? meta.models : [meta.primaryModel]).map(m => (
              <span key={m} className={`font-mono text-[11px] px-1.5 py-0.5 rounded-sm border ${modelBadgeClass(m)}`}>
                {shortModelName(m)}
              </span>
            ))}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-6 gap-3 mb-8">
        {[
          { label: 'User turns', value: meta.userTurns },
          { label: 'All messages', value: meta.messageCount },
          { label: 'Tokens in', value: formatNumber(meta.inputTokens) },
          { label: 'Tokens out', value: formatNumber(meta.outputTokens) },
          { label: 'Tool calls', value: meta.totalToolCalls },
          { label: 'Compactions', value: meta.compactions },
        ].map(stat => (
          <div key={stat.label} className="card px-4 py-3">
            <p className="microlabel">{stat.label}</p>
            <p className="mt-2 font-mono text-lg text-ink tabular-nums">{stat.value}</p>
          </div>
        ))}
      </div>

      {Object.keys(meta.toolCalls).length > 0 && (
        <div className="mb-6 flex flex-wrap gap-2 items-center">
          {Object.entries(meta.toolCalls).sort((a, b) => b[1] - a[1]).map(([name, count]) => (
            <span key={name} className="inline-flex items-center gap-1.5 font-mono text-[11px] px-1.5 py-0.5 rounded-sm border bg-overlay text-ink-dim border-line">
              {name} <span className="text-ink-faint tabular-nums">{count}</span>
            </span>
          ))}
          <span className="inline-flex items-center text-xs text-ink-faint font-mono tabular-nums">
            Agent time: {formatDuration(meta.activeMs)} · open {formatDuration(meta.durationMs)} · {formatNumber(totalTokens)} total tokens
            {meta.subagents && ` · includes ${meta.subagents.length} subagent${meta.subagents.length !== 1 ? 's' : ''}`}
          </span>
        </div>
      )}

      <div className="card overflow-hidden">
        <div className="px-5 py-3.5 border-b border-line flex items-center justify-between">
          <h2 className="microlabel">Conversation</h2>
          <span className="text-xs text-ink-faint font-mono tabular-nums">{entries.length} messages</span>
        </div>
        <div className="p-4">
          <ConversationView entries={entries} forceExpanded={printing} />
        </div>
      </div>
    </div>
  )
}
