'use client'

import Link from 'next/link'
import type { SessionMeta } from '@/lib/types'
import { formatNumber, formatRelativeTime, formatDuration, shortModelName, projectDisplayName } from '@/lib/utils'

interface SessionsTableProps {
  sessions: SessionMeta[]
  showProject?: boolean
  basePath?: string
}

const ENTRYPOINT_LABELS: Record<string, string> = {
  'claude-desktop': 'Desktop',
  cli: 'CLI',
  vscode: 'VS Code',
  jetbrains: 'JetBrains',
}

export default function SessionsTable({ sessions, showProject = true, basePath = '' }: SessionsTableProps) {
  if (sessions.length === 0) {
    return (
      <div className="text-center py-12 text-slate-500">
        <p className="text-sm">No sessions found</p>
      </div>
    )
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-slate-800">
            {showProject && (
              <th className="text-left py-3 px-4 text-xs font-medium text-slate-500 uppercase tracking-wider">
                Project
              </th>
            )}
            <th className="text-left py-3 px-4 text-xs font-medium text-slate-500 uppercase tracking-wider">
              First message
            </th>
            <th className="text-left py-3 px-4 text-xs font-medium text-slate-500 uppercase tracking-wider">
              When
            </th>
            <th className="text-right py-3 px-4 text-xs font-medium text-slate-500 uppercase tracking-wider">
              Turns
            </th>
            <th className="text-right py-3 px-4 text-xs font-medium text-slate-500 uppercase tracking-wider">
              Compactions
            </th>
            <th className="text-right py-3 px-4 text-xs font-medium text-slate-500 uppercase tracking-wider">
              Tokens
            </th>
            <th className="text-right py-3 px-4 text-xs font-medium text-slate-500 uppercase tracking-wider">
              Tools
            </th>
            <th className="text-left py-3 px-4 text-xs font-medium text-slate-500 uppercase tracking-wider">
              Models
            </th>
            <th className="text-right py-3 px-4 text-xs font-medium text-slate-500 uppercase tracking-wider">
              Duration
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-800/50">
          {sessions.map(session => (
            <tr
              key={session.filePath}
              className="hover:bg-slate-800/40 transition-colors group"
            >
              {showProject && (
                <td className="py-3 px-4">
                  <span className="text-blue-400/80 text-xs font-mono">
                    {projectDisplayName(session.projectPath)}
                  </span>
                </td>
              )}
              <td className="py-3 px-4 max-w-xs">
                <div className="flex items-center gap-2">
                  {session.source === 'cowork' && (
                    <span className="flex-shrink-0 text-xs px-1.5 py-0.5 rounded font-medium bg-violet-900/50 text-violet-300">
                      Cowork
                    </span>
                  )}
                  <Link
                    href={`${basePath}/sessions/${session.id}`}
                    className="text-slate-300 hover:text-slate-100 line-clamp-1 block group-hover:text-white transition-colors"
                  >
                    {session.firstUserMessage || (
                      <span className="text-slate-600 italic">empty session</span>
                    )}
                  </Link>
                </div>
                {session.gitBranch && (
                  <span className="text-xs text-slate-600 font-mono mt-0.5 block">
                    {session.gitBranch}
                  </span>
                )}
              </td>
              <td className="py-3 px-4 text-slate-500 whitespace-nowrap text-xs">
                {formatRelativeTime(session.startTime)}
              </td>
              <td className="py-3 px-4 text-right tabular-nums text-slate-400">
                {session.turns}
              </td>
              <td className="py-3 px-4 text-right tabular-nums text-slate-400">
                {session.compactions > 0 ? session.compactions : (
                  <span className="text-slate-700">—</span>
                )}
              </td>
              <td className="py-3 px-4 text-right tabular-nums text-slate-400">
                {formatNumber(session.inputTokens + session.outputTokens)}
              </td>
              <td className="py-3 px-4 text-right tabular-nums text-slate-400">
                {session.totalToolCalls > 0 ? session.totalToolCalls : (
                  <span className="text-slate-700">—</span>
                )}
              </td>
              <td className="py-3 px-4">
                <div className="flex flex-wrap gap-1">
                  {(session.models.length > 0 ? session.models : [session.primaryModel]).map(m => (
                    <span key={m} className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                      m.includes('opus')
                        ? 'bg-purple-900/50 text-purple-300'
                        : m.includes('sonnet')
                        ? 'bg-blue-900/50 text-blue-300'
                        : 'bg-slate-800 text-slate-400'
                    }`}>
                      {shortModelName(m)}
                    </span>
                  ))}
                </div>
              </td>
              <td className="py-3 px-4 text-right text-xs text-slate-500 whitespace-nowrap">
                {session.entrypoint && (
                  <span className="mr-2 text-slate-600">
                    {ENTRYPOINT_LABELS[session.entrypoint] || session.entrypoint}
                  </span>
                )}
                {formatDuration(session.durationMs)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
