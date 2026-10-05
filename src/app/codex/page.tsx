'use client'

import { useState, useMemo } from 'react'
import { useData } from '@/contexts/DataContext'
import { formatNumber } from '@/lib/utils'
import CodexActivityChart from '@/components/charts/CodexActivityChart'
import LeashMap, { type LeashPoint } from '@/components/charts/LeashMap'
import { chart } from '@/lib/theme'
import StatCard from '@/components/StatCard'
import { OriginBadge, HiddenAutomationsNote } from '@/components/Automations'
import Link from 'next/link'
import { formatDistanceToNow } from 'date-fns'

const ACTIVE_WINDOW_SECS = 30 * 60 // 30 minutes

function relativeTime(unixSec: number): string {
  try {
    return formatDistanceToNow(new Date(unixSec * 1000), { addSuffix: true })
  } catch {
    return '—'
  }
}

function projectShortName(cwd: string): string {
  const normalized = cwd.replace(/^\/Users\/[^/]+\//, '~/')
  const parts = normalized.split('/')
  return parts[parts.length - 1] || normalized
}

export default function CodexDashboardPage() {
  const { codex } = useData()
  const data = codex.data?.overview
  const [tab, setTab] = useState<'recent' | 'active'>('recent')

  // Recently-active sessions: updated within the last 30 minutes
  const activeSessions = useMemo(() => {
    const nowSec = Date.now() / 1000
    return (codex.data?.sessions ?? [])
      .filter(s => !s.archived && nowSec - s.updatedAt < ACTIVE_WINDOW_SECS)
      .sort((a, b) => b.updatedAt - a.updatedAt)
      .slice(0, 8)
  }, [codex.data?.sessions])

  const leashPoints = useMemo<LeashPoint[]>(() =>
    // Leash = calls per prompt you typed, so automations never belong here
    (codex.data?.sessions ?? []).filter(s => s.origin === 'interactive').map(s => ({
      id: s.id,
      href: `/codex/sessions/${s.id}`,
      title: s.title || s.firstUserMessage,
      prompts: s.userTurns,
      calls: s.totalToolCalls,
      activeMs: s.activeMs,
      startMs: s.createdAt * 1000,
      project: projectShortName(s.cwd),
      color: chart.codex,
    })), [codex.data?.sessions])

  if (!data) return null

  return (
    <div className="p-8">
      <div className="mb-8 flex items-end justify-between gap-6">
        <div>
        <p className="microlabel mb-2">Codex / Overview</p>
        <h1 className="font-display text-3xl font-semibold tracking-[-0.04em] text-ink">Dashboard</h1>
        <p className="text-sm text-ink-dim mt-1">Lifetime usage across all Codex sessions</p>
        <HiddenAutomationsNote hidden={codex.data?.hiddenAutomations} />
        </div>
        <p className="system-state hidden sm:inline-flex">Local index · Read only</p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <StatCard label="Sessions" value={formatNumber(data.totalSessions)} />
        <StatCard label="Projects" value={data.totalProjects} />
        <StatCard label="Total tokens" value={formatNumber(data.totalTokens)} />
        <StatCard label="Avg tokens / session" value={formatNumber(data.avgTokensPerSession)} />
      </div>

      {data.dailyStats.length > 0 && (
        <div className="card mb-6">
          <div className="px-5 py-3.5 border-b border-line">
            <h2 className="microlabel">Activity — last 30 days</h2>
            <p className="text-xs text-ink-faint mt-1">Sessions (bars) · tokens (line)</p>
          </div>
          <div className="chart-stage p-5">
            <CodexActivityChart data={data.dailyStats} />
          </div>
        </div>
      )}

      <div className="card mb-6">
        <div className="px-5 py-3.5 border-b border-line">
          <h2 className="microlabel">Leash map — last 8 weeks</h2>
          <p className="text-xs text-ink-faint mt-1">How far the agent runs on its own each time you prompt it</p>
        </div>
        <LeashMap points={leashPoints} />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        <div className="xl:col-span-2 card">
          {/* Header with Recent / Active toggle */}
          <div className="flex items-center justify-between px-5 py-3.5 border-b border-line">
            <div className="flex items-center border border-line rounded overflow-hidden">
              <button
                onClick={() => setTab('recent')}
                className={`px-3 py-1 font-mono text-[11px] uppercase tracking-[0.1em] transition-colors ${
                  tab === 'recent'
                    ? 'bg-overlay text-codex'
                    : 'text-ink-faint hover:text-ink-dim hover:bg-overlay/50'
                }`}
              >
                Recent
              </button>
              <button
                onClick={() => setTab('active')}
                className={`px-3 py-1 font-mono text-[11px] uppercase tracking-[0.1em] border-l border-line transition-colors flex items-center gap-1.5 ${
                  tab === 'active'
                    ? 'bg-overlay text-codex'
                    : 'text-ink-faint hover:text-ink-dim hover:bg-overlay/50'
                }`}
              >
                Active
                {activeSessions.length > 0 && (
                  <>
                    <span className="live-pulse w-1.5 h-1.5" />
                    <span className="font-mono tabular-nums text-ok">{activeSessions.length}</span>
                  </>
                )}
              </button>
            </div>
            <Link href="/codex/sessions" className="text-xs font-mono text-codex hover:underline underline-offset-4">
              View all →
            </Link>
          </div>

          {/* Recent tab */}
          {tab === 'recent' && (
            <div className="divide-y divide-line">
              {data.recentSessions.slice(0, 8).map(session => (
                <Link key={session.id} href={`/codex/sessions/${session.id}`} className="flex items-start gap-4 px-5 py-3 hover:bg-overlay/60 transition-colors group">
                  <div className="flex-1 min-w-0">
                    <p className="text-sm text-ink-dim group-hover:text-ink line-clamp-1 transition-colors">
                      {session.firstUserMessage || (
                        <span className="text-ink-faint italic">empty session</span>
                      )}
                    </p>
                    <p className="text-xs text-ink-faint font-mono mt-0.5">
                      {projectShortName(session.cwd)} · {relativeTime(session.createdAt)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 flex-shrink-0">
                    <OriginBadge origin={session.origin} />
                    <span className="font-mono text-[11px] px-1.5 py-0.5 rounded border bg-codex/10 text-codex border-codex/25">
                      {session.model}
                    </span>
                    <span className="text-xs text-ink-faint font-mono tabular-nums">
                      {formatNumber(session.tokensUsed)} tok
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          )}

          {/* Active tab — sessions updated within the last 30 min */}
          {tab === 'active' && (
            <div className="divide-y divide-line">
              {activeSessions.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-14 text-center">
                  <p className="microlabel">No recently active sessions</p>
                  <p className="text-sm text-ink-dim mt-2">Sessions updated in the last 30 minutes appear here</p>
                </div>
              ) : (
                activeSessions.map(s => (
                  <Link key={s.id} href={`/codex/sessions/${s.id}`}
                    className="flex items-center gap-3 px-5 py-3 hover:bg-overlay/60 transition-colors group">
                    <span className="live-pulse w-1.5 h-1.5 flex-shrink-0" />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm text-ink-dim group-hover:text-ink truncate transition-colors">
                        {s.firstUserMessage || <span className="text-ink-faint italic">empty session</span>}
                      </p>
                      <p className="text-xs text-ink-faint font-mono truncate mt-0.5" title={s.cwd}>
                        {projectShortName(s.cwd)} · updated {relativeTime(s.updatedAt)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 flex-shrink-0">
                      <span className="font-mono text-[11px] px-1.5 py-0.5 rounded border bg-codex/10 text-codex border-codex/25">
                        {s.model}
                      </span>
                      <span className="text-xs text-ink-faint font-mono tabular-nums">
                        {formatNumber(s.tokensUsed)} tok
                      </span>
                    </div>
                  </Link>
                ))
              )}
            </div>
          )}
        </div>

        <div className="card">
          <div className="flex items-center justify-between px-5 py-3.5 border-b border-line">
            <h2 className="microlabel">Top projects</h2>
            <Link href="/codex/projects" className="text-xs font-mono text-codex hover:underline underline-offset-4">
              View all →
            </Link>
          </div>
          <div className="divide-y divide-line">
            {data.topProjects.slice(0, 8).map(p => (
              <Link key={p.cwd} href={`/codex/projects/${encodeURIComponent(p.cwd)}`} className="flex items-center justify-between px-5 py-3 hover:bg-overlay/60 transition-colors group">
                <div className="min-w-0 flex-1">
                  <p className="text-sm text-ink-dim group-hover:text-ink truncate transition-colors">{p.projectName}</p>
                  <p className="text-xs text-ink-faint font-mono tabular-nums mt-0.5">{formatNumber(p.totalTokens)} tokens</p>
                </div>
                <span className="ml-3 text-xs text-ink-faint font-mono tabular-nums flex-shrink-0">
                  {p.sessions} session{p.sessions !== 1 ? 's' : ''}
                </span>
              </Link>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
