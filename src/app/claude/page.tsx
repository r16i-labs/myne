'use client'

import { useState, useMemo } from 'react'
import { useData } from '@/contexts/DataContext'
import { formatNumber, formatRelativeTime, projectDisplayName, shortModelName, modelBadgeClass, formatDuration } from '@/lib/utils'
import StatCard from '@/components/StatCard'
import { OriginBadge, HiddenAutomationsNote } from '@/components/Automations'
import ActivityChart from '@/components/charts/ActivityChart'
import LeashMap, { type LeashPoint } from '@/components/charts/LeashMap'
import { chart } from '@/lib/theme'
import Link from 'next/link'
import type { SessionMeta } from '@/lib/types'

function entrypointLabel(e: string): string {
  if (e === 'vscode') return 'VS Code'
  if (e === 'jetbrains') return 'JetBrains'
  if (e === 'cli') return 'CLI'
  return e || 'CLI'
}

function runningFor(startedAt: number): string {
  // startedAt is Unix ms; guard against bad data
  const secs = Math.max(0, Math.floor((Date.now() - startedAt) / 1000))
  if (secs < 60) return `${secs}s`
  const mins = Math.floor(secs / 60)
  if (mins < 60) return `${mins}m`
  const h = Math.floor(mins / 60)
  const m = mins % 60
  return m > 0 ? `${h}h ${m}m` : `${h}h`
}

export default function ClaudeDashboardPage() {
  const { claudeView } = useData()
  const data = claudeView?.overview
  const [tab, setTab] = useState<'recent' | 'active'>('recent')

  const leashPoints = useMemo<LeashPoint[]>(() =>
    // Leash = calls per prompt you typed, so automations never belong here
    (claudeView?.sessions ?? []).filter(s => s.origin === 'interactive').map(s => ({
      id: s.filePath,
      href: `/claude/sessions/${s.id}`,
      title: s.title || s.firstUserMessage,
      prompts: s.userTurns,
      calls: s.totalToolCalls + (s.subagentToolCalls ?? 0),
      activeMs: s.activeMs,
      startMs: new Date(s.startTime).getTime(),
      project: projectDisplayName(s.projectPath),
      color: s.source === 'cowork' ? chart.cowork : chart.claude,
    })), [claudeView?.sessions])

  if (!data) return null

  const totalTokens =
    data.totalInputTokens +
    data.totalOutputTokens +
    data.totalCacheCreationTokens +
    data.totalCacheReadTokens
  const activeSessions = data.activeSessions

  // Build a map from sessionId → SessionMeta for timing + linking
  const sessionMap = new Map<string, SessionMeta>()
  for (const s of claudeView?.sessions ?? []) {
    sessionMap.set(s.id, s)
  }

  return (
    <div className="p-8">
      <div className="mb-8 flex items-end justify-between gap-6">
        <div>
        <p className="microlabel mb-2">Claude Code / Overview</p>
        <h1 className="font-display text-3xl font-semibold tracking-[-0.04em] text-ink">Dashboard</h1>
        <p className="text-sm text-ink-dim mt-1">Lifetime usage across all Claude Code sessions</p>
        <HiddenAutomationsNote hidden={claudeView?.hiddenAutomations} />
        </div>
        <p className="system-state hidden sm:inline-flex">Local index · Read only</p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-6 gap-4 mb-8">
        <StatCard label="Sessions" value={formatNumber(data.totalSessions)} />
        <StatCard label="Projects" value={data.totalProjects} />
        <StatCard label="Total tokens" value={formatNumber(totalTokens)} sub={`${formatNumber(data.totalInputTokens)} in · ${formatNumber(data.totalOutputTokens)} out`} />
        <StatCard label="Cache reads" value={formatNumber(data.totalCacheReadTokens)} sub={`${formatNumber(data.totalCacheCreationTokens)} written`} />
        <StatCard label="Tool calls" value={formatNumber(data.totalToolCalls)} />
        <StatCard label="Models used" value={new Set(data.modelBreakdown.map(m => shortModelName(m.model))).size} sub={Array.from(new Set(data.modelBreakdown.map(m => shortModelName(m.model)))).join(' · ')} />
      </div>

      <div className="card mb-6">
        <div className="px-5 py-3.5 border-b border-line">
          <h2 className="microlabel">Activity — last 30 days</h2>
          <p className="text-xs text-ink-faint mt-1">Sessions per day (bars) · tokens per day (line)</p>
        </div>
        <div className="chart-stage p-5">
          <ActivityChart data={data.dailyStats} />
        </div>
      </div>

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
                    ? 'bg-overlay text-claude'
                    : 'text-ink-faint hover:text-ink-dim hover:bg-overlay/50'
                }`}
              >
                Recent
              </button>
              <button
                onClick={() => setTab('active')}
                className={`px-3 py-1 font-mono text-[11px] uppercase tracking-[0.1em] border-l border-line transition-colors flex items-center gap-1.5 ${
                  tab === 'active'
                    ? 'bg-overlay text-claude'
                    : 'text-ink-faint hover:text-ink-dim hover:bg-overlay/50'
                }`}
              >
                Active
                {activeSessions.length > 0 && (
                  <>
                    <span className="live-pulse w-1.5 h-1.5" />
                    <span className="tabular-nums text-ok">{activeSessions.length}</span>
                  </>
                )}
              </button>
            </div>
            <Link href="/claude/sessions" className="text-xs font-mono text-claude hover:underline underline-offset-4">View all →</Link>
          </div>

          {/* Recent tab */}
          {tab === 'recent' && (
            <div className="divide-y divide-line">
              {data.recentSessions.slice(0, 8).map(session => (
                <Link key={session.filePath} href={`/claude/sessions/${session.id}`}
                  className="flex items-center gap-4 px-5 py-3 hover:bg-overlay/60 transition-colors group">
                  <div className="flex-1 min-w-0">
                    <p className="text-sm text-ink-dim group-hover:text-ink line-clamp-1 transition-colors">
                      {session.firstUserMessage || <span className="text-ink-faint italic">empty session</span>}
                    </p>
                    <p className="text-xs text-ink-faint font-mono mt-0.5">
                      {projectDisplayName(session.projectPath)} · {formatRelativeTime(session.startTime)}
                    </p>
                  </div>
                  <div className="flex items-center gap-3 flex-shrink-0">
                    <OriginBadge origin={session.origin} />
                    <span className={`font-mono text-[11px] px-1.5 py-0.5 rounded border ${modelBadgeClass(session.primaryModel)}`}>
                      {shortModelName(session.primaryModel)}
                    </span>
                    <span className="text-xs text-ink-faint font-mono tabular-nums w-16 text-right">{formatDuration(session.activeMs)}</span>
                  </div>
                </Link>
              ))}
            </div>
          )}

          {/* Active tab */}
          {tab === 'active' && (
            <div className="divide-y divide-line">
              {activeSessions.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-14 text-center">
                  <p className="microlabel">No active sessions</p>
                  <p className="text-sm text-ink-dim mt-2">Running Claude Code sessions will appear here</p>
                </div>
              ) : (
                activeSessions.map(s => {
                  const meta = sessionMap.get(s.sessionId)
                  const projectName = meta
                    ? projectDisplayName(meta.projectPath)
                    : projectDisplayName(s.cwd)
                  // Prefer JSONL startTime over process startedAt
                  const elapsed = meta
                    ? runningFor(new Date(meta.startTime).getTime())
                    : runningFor(s.startedAt)
                  return (
                    <div key={s.pid} className="flex items-center gap-3 px-5 py-3 hover:bg-overlay/60 transition-colors group">
                      <span className="live-pulse w-1.5 h-1.5 flex-shrink-0" />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm text-ink-dim group-hover:text-ink truncate transition-colors">
                          {meta?.firstUserMessage || projectName}
                        </p>
                        <p className="text-xs text-ink-faint font-mono truncate mt-0.5" title={s.cwd}>
                          {s.cwd}
                        </p>
                      </div>
                      <div className="flex items-center gap-2.5 flex-shrink-0">
                        <span className="font-mono text-[11px] px-1.5 py-0.5 rounded border bg-overlay text-ink-faint border-line">
                          {entrypointLabel(s.entrypoint)}
                        </span>
                        <span className="text-xs text-ok font-mono tabular-nums w-14 text-right">
                          {elapsed}
                        </span>
                        {meta ? (
                          <Link
                            href={`/claude/sessions/${meta.id}`}
                            className="text-xs font-mono text-claude hover:underline underline-offset-4 transition-colors"
                          >
                            View →
                          </Link>
                        ) : (
                          <span className="text-xs text-ink-faint w-10" />
                        )}
                      </div>
                    </div>
                  )
                })
              )}
            </div>
          )}
        </div>

        <div className="card">
          <div className="flex items-center justify-between px-5 py-3.5 border-b border-line">
            <h2 className="microlabel">Top projects</h2>
            <Link href="/claude/projects" className="text-xs font-mono text-claude hover:underline underline-offset-4">View all →</Link>
          </div>
          <div className="divide-y divide-line">
            {data.topProjects.slice(0, 8).map(p => (
              <Link key={p.slug} href={`/claude/projects/${encodeURIComponent(p.slug)}`}
                className="flex items-center justify-between px-5 py-3 hover:bg-overlay/60 transition-colors group">
                <div className="min-w-0 flex-1">
                  <p className="text-sm text-ink-dim group-hover:text-ink truncate transition-colors">{projectDisplayName(p.displayPath)}</p>
                  <p className="text-xs text-ink-faint font-mono tabular-nums mt-0.5">{formatNumber(p.inputTokens + p.outputTokens)} tokens</p>
                </div>
                <span className="ml-3 text-xs text-ink-faint font-mono tabular-nums flex-shrink-0">{p.sessions} session{p.sessions !== 1 ? 's' : ''}</span>
              </Link>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
