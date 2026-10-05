'use client'

import { useEffect, useRef } from 'react'
import Link from 'next/link'
import { OriginBadge } from './Automations'
import { useRouter } from 'next/navigation'
import type { SessionMeta } from '@/lib/types'
import { formatNumber, formatRelativeTime, formatDuration, shortModelName, modelBadgeClass, projectDisplayName } from '@/lib/utils'
import { useListKeys } from '@/hooks/useListKeys'

interface SessionsTableProps {
  sessions: SessionMeta[]
  showProject?: boolean
  basePath?: string
  /** Enable j/k row selection + Enter to open. */
  keyboardNav?: boolean
}

const ENTRYPOINT_LABELS: Record<string, string> = {
  'claude-desktop': 'Desktop',
  cli: 'CLI',
  vscode: 'VS Code',
  jetbrains: 'JetBrains',
}

export default function SessionsTable({ sessions, showProject = true, basePath = '', keyboardNav = false }: SessionsTableProps) {
  const router = useRouter()
  const rowRefs = useRef<(HTMLTableRowElement | null)[]>([])
  const selected = useListKeys(
    keyboardNav ? sessions.length : 0,
    i => router.push(`${basePath}/sessions/${sessions[i].id}`),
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
      <table className="w-full text-sm">
        <thead>
          <tr className="bg-raised border-b border-line">
            {showProject && (
              <th className="text-left py-3 px-4 microlabel font-normal">
                Project
              </th>
            )}
            <th className="text-left py-3 px-4 microlabel font-normal">
              First message
            </th>
            <th className="text-left py-3 px-4 microlabel font-normal">
              When
            </th>
            <th className="text-right py-3 px-4 microlabel font-normal">
              Turns
            </th>
            <th className="text-right py-3 px-4 microlabel font-normal">
              Compactions
            </th>
            <th className="text-right py-3 px-4 microlabel font-normal">
              Tokens
            </th>
            <th className="text-right py-3 px-4 microlabel font-normal">
              Tools
            </th>
            <th className="text-left py-3 px-4 microlabel font-normal">
              Models
            </th>
            <th className="text-right py-3 px-4 microlabel font-normal" title="Time the agent spent working, not how long the session was open">
              Agent time
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {sessions.map((session, i) => (
            <tr
              key={session.filePath}
              ref={el => { rowRefs.current[i] = el }}
              className={`transition-colors group ${keyboardNav && i === selected ? 'bg-overlay' : 'hover:bg-overlay/60'}`}
            >
              {showProject && (
                <td className="py-3 px-4">
                  <span className="text-ink-dim text-xs font-mono">
                    {projectDisplayName(session.projectPath)}
                  </span>
                </td>
              )}
              <td className="py-3 px-4 max-w-xs">
                <div className="flex items-center gap-2">
                  {session.source === 'cowork' && (
                    <span className="flex-shrink-0 font-mono text-[11px] px-1.5 py-0.5 rounded border bg-cowork/10 text-cowork border-cowork/25">
                      Cowork
                    </span>
                  )}
                  <OriginBadge origin={session.origin} />
                  <Link
                    href={`${basePath}/sessions/${session.id}`}
                    className="text-ink-dim hover:text-ink line-clamp-1 block group-hover:text-ink transition-colors"
                  >
                    {session.firstUserMessage || (
                      <span className="text-ink-faint italic">empty session</span>
                    )}
                  </Link>
                </div>
                {session.gitBranch && (
                  <span className="text-xs text-ink-faint font-mono mt-0.5 block">
                    {session.gitBranch}
                  </span>
                )}
              </td>
              <td className="py-3 px-4 text-ink-faint whitespace-nowrap font-mono tabular-nums text-xs">
                {formatRelativeTime(session.startTime)}
              </td>
              <td className="py-3 px-4 text-right font-mono tabular-nums text-xs text-ink-dim">
                {session.turns}
              </td>
              <td className="py-3 px-4 text-right font-mono tabular-nums text-xs text-ink-dim">
                {session.compactions > 0 ? session.compactions : (
                  <span className="text-ink-faint">—</span>
                )}
              </td>
              <td className="py-3 px-4 text-right font-mono tabular-nums text-xs text-ink-dim">
                {formatNumber(session.inputTokens + session.outputTokens)}
              </td>
              <td className="py-3 px-4 text-right font-mono tabular-nums text-xs text-ink-dim">
                {session.totalToolCalls > 0 ? session.totalToolCalls : (
                  <span className="text-ink-faint">—</span>
                )}
              </td>
              <td className="py-3 px-4">
                <div className="flex flex-wrap gap-1">
                  {(session.models.length > 0 ? session.models : [session.primaryModel]).map(m => (
                    <span key={m} className={`font-mono text-[11px] px-1.5 py-0.5 rounded border ${modelBadgeClass(m)}`}>
                      {shortModelName(m)}
                    </span>
                  ))}
                </div>
              </td>
              <td className="py-3 px-4 text-right font-mono tabular-nums text-xs text-ink-faint whitespace-nowrap">
                {session.entrypoint && (
                  <span className="mr-2">
                    {ENTRYPOINT_LABELS[session.entrypoint] || session.entrypoint}
                  </span>
                )}
                {formatDuration(session.activeMs)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
