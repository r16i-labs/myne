'use client'

import { useState } from 'react'
import type { CodexConversationEntry } from '@/lib/types'
import { formatDateTime, formatNumber } from '@/lib/utils'

function TerminalBlock({
  name,
  args,
  output,
  timestamp,
  inputTokens,
  outputTokens,
}: {
  name: string
  args: Record<string, unknown>
  output?: string
  timestamp?: string
  inputTokens?: number
  outputTokens?: number
}) {
  const [expanded, setExpanded] = useState(false)
  const cmd = (args.cmd as string) || JSON.stringify(args)
  const workdir = args.workdir as string | undefined
  const isLongOutput = (output?.length ?? 0) > 300

  return (
    <div className="mt-2 rounded-lg border border-slate-700/50 overflow-hidden text-xs font-mono">
      {/* header */}
      <div
        className="flex items-center gap-2 px-3 py-2 bg-slate-800 cursor-pointer select-none"
        onClick={() => setExpanded(v => !v)}
      >
        <svg
          className="w-3.5 h-3.5 text-green-400 flex-shrink-0"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M8 9l3 3-3 3m5 0h3"
          />
        </svg>
        <span className="font-semibold text-green-300">{name}</span>
        {workdir && (
          <span className="text-slate-600 truncate max-w-xs">
            {workdir.replace(/^\/Users\/[^/]+/, '~')}
          </span>
        )}
        <span className="ml-auto flex items-center gap-3">
          {inputTokens != null && (
            <span className="text-slate-600 tabular-nums text-xs">
              ↑{formatNumber(inputTokens)} ↓{formatNumber(outputTokens ?? 0)}
            </span>
          )}
          {timestamp && (
            <span className="text-slate-600 tabular-nums text-xs">
              {formatDateTime(timestamp)}
            </span>
          )}
        </span>
        {output !== undefined && output.length > 0 && (
          <span className="text-slate-500">{expanded ? '▼' : '▶'}</span>
        )}
      </div>

      {/* command */}
      {cmd && (
        <div className="px-3 py-2 bg-slate-900/70 text-slate-300 whitespace-pre-wrap break-all border-t border-slate-700/40">
          {cmd}
        </div>
      )}

      {/* output */}
      {output !== undefined && expanded && (
        <div className="px-3 py-2 bg-black/30 text-slate-400 whitespace-pre-wrap border-t border-slate-700/40 max-h-96 overflow-y-auto">
          {isLongOutput ? output.slice(0, 2000) + (output.length > 2000 ? '\n…[truncated]' : '') : output}
        </div>
      )}
      {output !== undefined && !expanded && (
        <div
          className="px-3 py-1.5 text-slate-600 bg-black/20 border-t border-slate-700/30 cursor-pointer hover:text-slate-500"
          onClick={() => setExpanded(true)}
        >
          {output.split('\n')[0].slice(0, 120) || '(empty output)'}
          {output.length > 120 && '…'}
        </div>
      )}
    </div>
  )
}

interface ConversationViewProps {
  entries: CodexConversationEntry[]
}

export default function CodexConversationView({ entries }: ConversationViewProps) {
  // Group consecutive tool_call + tool_result pairs so they render together
  type Group =
    | { kind: 'message'; entry: CodexConversationEntry }
    | { kind: 'tool'; call: CodexConversationEntry; result?: CodexConversationEntry }

  const groups: Group[] = []
  let i = 0
  while (i < entries.length) {
    const e = entries[i]
    if (e.type === 'tool_call') {
      const result = entries[i + 1]?.type === 'tool_result' ? entries[i + 1] : undefined
      groups.push({ kind: 'tool', call: e, result })
      i += result ? 2 : 1
    } else {
      groups.push({ kind: 'message', entry: e })
      i++
    }
  }

  return (
    <div className="space-y-1">
      {groups.map((group, idx) => {
        if (group.kind === 'tool') {
          return (
            <div key={idx} className="px-4 py-2">
              <TerminalBlock
                name={group.call.toolName || 'exec_command'}
                args={group.call.toolArgs || {}}
                output={group.result?.toolOutput}
                timestamp={group.call.timestamp}
                inputTokens={group.result?.inputTokens ?? group.call.inputTokens}
                outputTokens={group.result?.outputTokens ?? group.call.outputTokens}
              />
            </div>
          )
        }

        const entry = group.entry
        const isUser = entry.type === 'user'

        // Skip entries that have no renderable text (e.g. orphaned tool_result, empty assistant turns)
        if (!entry.text?.trim()) return null

        return (
          <div
            key={idx}
            className={`flex gap-3 px-4 py-4 rounded-xl ${
              isUser ? 'bg-slate-800/60' : 'bg-transparent'
            }`}
          >
            {/* Avatar */}
            <div
              className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0 mt-0.5 ${
                isUser ? 'bg-slate-600 text-slate-200' : 'bg-green-700 text-white'
              }`}
            >
              {isUser ? 'U' : 'C'}
            </div>

            {/* Content */}
            <div className="flex-1 min-w-0 overflow-hidden">
              <div className="flex items-center gap-2 mb-2">
                <span
                  className={`text-xs font-semibold ${
                    isUser ? 'text-slate-300' : 'text-green-400'
                  }`}
                >
                  {isUser ? 'You' : 'Codex'}
                </span>
                <span className="ml-auto flex items-center gap-3">
                  {entry.inputTokens != null && (
                    <span className="text-xs text-slate-600 tabular-nums">
                      ↑{formatNumber(entry.inputTokens)} ↓{formatNumber(entry.outputTokens ?? 0)}
                    </span>
                  )}
                  {entry.timestamp && (
                    <span className="text-xs text-slate-600 tabular-nums">
                      {formatDateTime(entry.timestamp)}
                    </span>
                  )}
                </span>
              </div>
              <p className="text-slate-300 text-sm whitespace-pre-wrap leading-relaxed">
                {entry.text}
              </p>
            </div>
          </div>
        )
      })}
    </div>
  )
}
