'use client'

import { useState } from 'react'
import type { CodexConversationEntry } from '@/lib/types'
import { formatDateTime, formatNumber } from '@/lib/utils'

function TerminalBlock({
  name,
  args,
  output: rawOutput,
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
  // Defensive: parser normalizes this to a string, but guard against any
  // non-string value slipping through so string ops below never crash.
  const output = typeof rawOutput === 'string' ? rawOutput : rawOutput == null ? undefined : String(rawOutput)
  const cmd = (args.cmd as string) || JSON.stringify(args)
  const workdir = args.workdir as string | undefined
  const isLongOutput = (output?.length ?? 0) > 300

  return (
    <div className="mt-2 bg-overlay border border-line rounded-sm overflow-hidden font-mono text-xs">
      {/* header */}
      <div
        className="flex items-center gap-2 px-3 py-2 cursor-pointer select-none"
        onClick={() => setExpanded(v => !v)}
      >
        <span className="microlabel">tool</span>
        <span className="text-ink">{name}</span>
        {workdir && (
          <span className="text-ink-faint truncate max-w-xs">
            {workdir.replace(/^\/Users\/[^/]+/, '~')}
          </span>
        )}
        <span className="ml-auto flex items-center gap-3">
          {inputTokens != null && (
            <span className="text-ink-faint tabular-nums text-xs">
              ↑{formatNumber(inputTokens)} ↓{formatNumber(outputTokens ?? 0)}
            </span>
          )}
          {timestamp && (
            <span className="text-ink-faint tabular-nums text-xs">
              {formatDateTime(timestamp)}
            </span>
          )}
        </span>
        {output !== undefined && output.length > 0 && (
          <span className="text-ink-faint">{expanded ? '▼' : '▶'}</span>
        )}
      </div>

      {/* command */}
      {cmd && (
        <div className="px-3 py-2 text-ink-dim whitespace-pre-wrap break-all border-t border-line">
          {cmd}
        </div>
      )}

      {/* output */}
      {output !== undefined && expanded && (
        <div className="px-3 py-2 text-ink-dim whitespace-pre-wrap border-t border-line max-h-96 overflow-y-auto">
          {isLongOutput ? output.slice(0, 2000) + (output.length > 2000 ? '\n…[truncated]' : '') : output}
        </div>
      )}
      {output !== undefined && !expanded && (
        <div
          className="px-3 py-1.5 text-ink-faint border-t border-line cursor-pointer hover:text-ink-dim transition-colors"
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
            className={`px-4 py-4 border-l-2 ${
              isUser ? 'border-line' : 'border-codex/50'
            }`}
          >
            {/* Header */}
            <div className="flex items-center gap-2 mb-2">
              <span className={`microlabel ${isUser ? '' : 'text-codex'}`}>
                {isUser ? 'You' : 'Codex'}
              </span>
              <span className="ml-auto flex items-center gap-3">
                {entry.inputTokens != null && (
                  <span className="text-xs text-ink-faint font-mono tabular-nums">
                    ↑{formatNumber(entry.inputTokens)} ↓{formatNumber(entry.outputTokens ?? 0)}
                  </span>
                )}
                {entry.timestamp && (
                  <span className="text-xs text-ink-faint font-mono tabular-nums">
                    {formatDateTime(entry.timestamp)}
                  </span>
                )}
              </span>
            </div>

            {/* Content */}
            <div className="min-w-0 overflow-hidden">
              <p className="text-ink-dim text-sm whitespace-pre-wrap leading-relaxed">
                {entry.text}
              </p>
            </div>
          </div>
        )
      })}
    </div>
  )
}
