'use client'

import { useState, useEffect, use } from 'react'
import { useData } from '@/contexts/DataContext'
import { formatNumber, formatDateTime, formatDuration, shortModelName, projectDisplayName } from '@/lib/utils'
import ConversationView from '@/components/ConversationView'
import Link from 'next/link'
import type { SessionDetail } from '@/lib/types'

interface Props {
  params: Promise<{ id: string }>
}

export default function ClaudeSessionDetailPage({ params }: Props) {
  const { id } = use(params)
  const { loadClaudeSessionDetail } = useData()
  const [detail, setDetail] = useState<SessionDetail | null>(null)
  const [loading, setLoading] = useState(true)
  const [notFound, setNotFound] = useState(false)
  const [printing, setPrinting] = useState(false)

  useEffect(() => {
    setLoading(true)
    loadClaudeSessionDetail(id).then(d => {
      if (!d) setNotFound(true)
      else setDetail(d)
    }).finally(() => setLoading(false))
  }, [id, loadClaudeSessionDetail])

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
          <div className="inline-block w-6 h-6 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
          <p className="text-sm text-slate-500 mt-3">Loading session…</p>
        </div>
      </div>
    )
  }

  if (notFound || !detail) {
    return (
      <div className="p-8">
        <Link href="/claude/sessions" className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-300 mb-6 transition-colors">
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg>
          Sessions
        </Link>
        <p className="text-slate-500">Session not found.</p>
      </div>
    )
  }

  const { meta, entries } = detail
  const totalTokens = meta.inputTokens + meta.outputTokens

  return (
    <div id="print-root" className="p-8">
      <div className="flex items-center justify-between mb-6 no-print">
        <Link href="/claude/sessions" className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-300 transition-colors">
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg>
          Sessions
        </Link>
        <button
          onClick={() => setPrinting(true)}
          disabled={printing}
          className="inline-flex items-center gap-1.5 text-sm px-3 py-1.5 rounded-lg border border-slate-700 text-slate-300 hover:bg-slate-800 disabled:opacity-50 transition-colors"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" /></svg>
          {printing ? 'Preparing…' : 'Save as PDF'}
        </button>
      </div>

      <div className="mb-6">
        <div className="flex items-start justify-between gap-4">
          <div className="flex-1 min-w-0">
            <h1 className="text-lg font-semibold text-slate-100 leading-snug">
              {meta.firstUserMessage || <span className="text-slate-500 italic">Empty session</span>}
            </h1>
            <div className="flex items-center gap-3 mt-2 text-xs text-slate-500 flex-wrap">
              <span className="font-mono text-blue-400/70">{projectDisplayName(meta.projectPath)}</span>
              {meta.gitBranch && <span className="font-mono text-slate-600">{meta.gitBranch}</span>}
              <span>{formatDateTime(meta.startTime)}</span>
              <span className="font-mono text-slate-700">{meta.id.slice(0, 8)}…</span>
            </div>
          </div>
          <div className="flex items-center gap-2 flex-shrink-0 flex-wrap justify-end">
            {meta.entrypoint && (
              <span className="px-2 py-1 bg-slate-800 rounded text-xs text-slate-400">
                {meta.entrypoint === 'claude-desktop' ? 'Desktop' : meta.entrypoint}
              </span>
            )}
            {(meta.models.length > 0 ? meta.models : [meta.primaryModel]).map(m => (
              <span key={m} className={`text-xs px-2.5 py-1 rounded-full font-medium ${m.includes('opus') ? 'bg-purple-900/50 text-purple-300' : m.includes('sonnet') ? 'bg-blue-900/50 text-blue-300' : 'bg-slate-800 text-slate-400'}`}>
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
          <div key={stat.label} className="bg-slate-900 border border-slate-800 rounded-lg px-4 py-3">
            <p className="text-xs text-slate-600 mb-1">{stat.label}</p>
            <p className="text-lg font-bold text-slate-200 tabular-nums">{stat.value}</p>
          </div>
        ))}
      </div>

      {Object.keys(meta.toolCalls).length > 0 && (
        <div className="mb-6 flex flex-wrap gap-2">
          {Object.entries(meta.toolCalls).sort((a, b) => b[1] - a[1]).map(([name, count]) => (
            <span key={name} className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-amber-950/40 border border-amber-900/40 rounded-full text-xs text-amber-300/80">
              <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" /></svg>
              {name} <span className="text-amber-500">{count}</span>
            </span>
          ))}
          <span className="inline-flex items-center px-2.5 py-1 text-xs text-slate-600">
            Duration: {formatDuration(meta.durationMs)} · {formatNumber(totalTokens)} total tokens
          </span>
        </div>
      )}

      <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
        <div className="px-5 py-3 border-b border-slate-800 flex items-center justify-between">
          <h2 className="text-sm font-medium text-slate-400">Conversation</h2>
          <span className="text-xs text-slate-600">{entries.length} messages</span>
        </div>
        <div className="p-4">
          <ConversationView entries={entries} forceExpanded={printing} />
        </div>
      </div>
    </div>
  )
}
