'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { OriginBadge } from './Automations'
import { useRouter } from 'next/navigation'
import type { SessionMeta } from '@/lib/types'
import { formatNumber, formatRelativeTime, formatDuration, shortModelName, modelBadgeClass, appBadgeClass, projectDisplayName } from '@/lib/utils'
import { useListKeys } from '@/hooks/useListKeys'

interface SessionsTableProps {
  sessions: SessionMeta[]
  showProject?: boolean
  basePath?: string
  /** Enable j/k row selection + Enter to open. */
  keyboardNav?: boolean
  /** Subagents to show even while their session is collapsed, e.g. search hits. */
  revealSubagent?: (s: SessionMeta) => boolean
}

const ENTRYPOINT_LABELS: Record<string, string> = {
  'claude-desktop': 'Desktop',
  cli: 'CLI',
  vscode: 'VS Code',
  jetbrains: 'JetBrains',
}

/** A column header drawn as an icon; hover or a screen reader gives its name. */
function GlyphHeader({ name, path }: { name: string; path: string }) {
  return (
    <th className="py-3 px-2 font-normal" title={name}>
      <span className="sr-only">{name}</span>
      <svg className="w-4 h-4 ml-auto text-ink-faint" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d={path} />
      </svg>
    </th>
  )
}

const GLYPHS = {
  // speech bubble, arrows pointing inward, wrench
  turns: 'M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z',
  compactions: 'M9 9V4.5M9 9H4.5M9 9L3.75 3.75M9 15v4.5M9 15H4.5M9 15l-5.25 5.25M15 9h4.5M15 9V4.5M15 9l5.25-5.25M15 15h4.5M15 15v4.5m0-4.5l5.25 5.25',
  tools: 'M21.75 6.75a4.5 4.5 0 01-4.884 4.484c-1.076-.091-2.264.071-2.95.904l-7.152 8.684a2.548 2.548 0 11-3.586-3.586l8.684-7.152c.833-.686.995-1.874.904-2.95a4.5 4.5 0 016.336-4.486l-3.276 3.276a3.004 3.004 0 002.25 2.25l3.276-3.276c.256.565.398 1.192.398 1.852z',
}

/** Where a session was run: CLI, Desktop, … */
export function appLabel(entrypoint: string): string {
  return ENTRYPOINT_LABELS[entrypoint] || entrypoint
}

export default function SessionsTable({ sessions, showProject = true, basePath = '', keyboardNav = false, revealSubagent }: SessionsTableProps) {
  const router = useRouter()
  const rowRefs = useRef<(HTMLTableRowElement | null)[]>([])
  const [expanded, setExpanded] = useState<Set<string>>(new Set())
  const toggle = (path: string) => setExpanded(prev => {
    const next = new Set(prev)
    if (!next.delete(path)) next.add(path)
    return next
  })

  // Sessions in order, each followed by whichever of its subagents are showing
  const rows = useMemo(
    () => sessions.flatMap(s => [
      { session: s, nested: false },
      ...(s.subagents ?? [])
        .filter(sub => expanded.has(s.filePath) || revealSubagent?.(sub))
        .map(sub => ({ session: sub, nested: true })),
    ]),
    [sessions, expanded, revealSubagent],
  )
  const selected = useListKeys(
    keyboardNav ? rows.length : 0,
    i => router.push(`${basePath}/sessions/${rows[i].session.id}`),
  )

  useEffect(() => {
    if (selected >= 0) rowRefs.current[selected]?.scrollIntoView({ block: 'nearest' })
  }, [selected])

  if (sessions.length === 0) {
    return (
      <div className="text-center py-12">
        <p className="microlabel">No sessions found</p>
      </div>
    )
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm [&_tr>*:last-child]:pr-4">
        <thead>
          <tr className="bg-raised border-b border-line">
            <th className="w-full text-left py-3 px-4 microlabel font-normal">
              First message
            </th>
            <th className="text-left py-3 px-3 microlabel font-normal whitespace-nowrap">
              When
            </th>
            <th className="text-right py-3 px-3 microlabel font-normal whitespace-nowrap">
              Tokens
            </th>
            <th className="text-left py-3 px-3 microlabel font-normal whitespace-nowrap">
              Models
            </th>
            <th className="text-right py-3 px-3 microlabel font-normal whitespace-nowrap" title="Time the agent spent working, not how long the session was open">
              Active time
            </th>
            <th className="text-left py-3 px-3 microlabel font-normal whitespace-nowrap">
              App
            </th>
            <GlyphHeader name="Turns" path={GLYPHS.turns} />
            <GlyphHeader name="Compactions" path={GLYPHS.compactions} />
            <GlyphHeader name="Tool calls" path={GLYPHS.tools} />
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {rows.map(({ session, nested }, i) => (
            <tr
              key={session.filePath}
              ref={el => { rowRefs.current[i] = el }}
              className={`transition-colors group ${keyboardNav && i === selected ? 'bg-overlay' : nested ? 'bg-raised hover:bg-overlay/60' : 'hover:bg-overlay/60'}`}
            >
              {/* w-full takes the spare width; max-w-0 stops long text widening the table */}
              <td className="py-3 px-4 w-full min-w-72 max-w-0">
                <div className="flex items-baseline gap-2">
                  {nested && <span className="flex-shrink-0 pl-1 font-mono text-ink-faint" aria-hidden="true">└</span>}
                  {session.source === 'cowork' && (
                    <span className="flex-shrink-0 font-mono text-[11px] px-1.5 py-0.5 rounded border bg-cowork/10 text-cowork border-cowork/25">
                      Cowork
                    </span>
                  )}
                  {!nested && <OriginBadge origin={session.isSubagent ? 'subagent' : session.origin} />}
                  <Link
                    href={`${basePath}/sessions/${session.id}`}
                    title={session.firstUserMessage}
                    className={`line-clamp-2 leading-snug transition-colors ${nested ? 'text-ink-dim group-hover:text-ink' : 'text-ink'}`}
                  >
                    {session.firstUserMessage || (
                      <span className="text-ink-faint italic">empty session</span>
                    )}
                  </Link>
                </div>
                {!nested && (showProject || session.gitBranch || session.subagents) && (
                  <span className="text-xs text-ink-faint font-mono mt-1 flex items-center gap-2">
                    {showProject && <span className="truncate text-ink-dim">{projectDisplayName(session.projectPath)}</span>}
                    {showProject && session.gitBranch && <span aria-hidden="true">·</span>}
                    {session.gitBranch && <span className="truncate">{session.gitBranch}</span>}
                    {session.subagents && (
                      <button
                        onClick={() => toggle(session.filePath)}
                        aria-expanded={expanded.has(session.filePath)}
                        className="flex-shrink-0 inline-flex items-center gap-1 tabular-nums text-ink-dim hover:text-ink transition-colors"
                      >
                        <svg className={`w-3 h-3 text-ink-faint transition-transform ${expanded.has(session.filePath) ? 'rotate-90' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                        </svg>
                        {session.subagents.length} subagent{session.subagents.length !== 1 ? 's' : ''}
                      </button>
                    )}
                  </span>
                )}
              </td>
              <td className="py-3 px-3 text-ink-faint whitespace-nowrap font-mono tabular-nums text-xs">
                {formatRelativeTime(session.startTime)}
              </td>
              <td className="py-3 px-3 text-right font-mono tabular-nums text-xs text-ink-dim">
                {formatNumber(session.inputTokens + session.outputTokens)}
              </td>
              <td className="py-3 px-3">
                <div className="flex flex-wrap gap-1 min-w-28">
                  {(session.models.length > 0 ? session.models : [session.primaryModel]).map(m => (
                    <span key={m} className={`font-mono text-[11px] px-1.5 py-0.5 rounded border ${modelBadgeClass(m)}`}>
                      {shortModelName(m)}
                    </span>
                  ))}
                </div>
              </td>
              <td className="py-3 px-3 text-right font-mono tabular-nums text-xs text-ink-faint whitespace-nowrap">
                {formatDuration(session.activeMs)}
              </td>
              <td className="py-3 px-3">
                {session.entrypoint && (
                  <span className={`inline-block align-middle font-mono text-[11px] px-1.5 py-0.5 rounded border whitespace-nowrap ${appBadgeClass(session.entrypoint)}`}>
                    {appLabel(session.entrypoint)}
                  </span>
                )}
              </td>
              <td className="py-3 px-2 text-right font-mono tabular-nums text-xs text-ink-dim">
                {session.turns}
              </td>
              <td className="py-3 px-2 text-right font-mono tabular-nums text-xs text-ink-dim">
                {session.compactions > 0 ? session.compactions : (
                  <span className="text-ink-faint">—</span>
                )}
              </td>
              <td className="py-3 px-2 text-right font-mono tabular-nums text-xs text-ink-dim">
                {session.totalToolCalls > 0 ? session.totalToolCalls : (
                  <span className="text-ink-faint">—</span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
