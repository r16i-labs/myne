'use client'

import { createContext, useContext, useState } from 'react'
import type { SessionEntry, ContentBlock } from '@/lib/types'
import { isInjected } from '@/lib/browser/parse-claude'
import { formatNumber, formatDateTime } from '@/lib/utils'

// When true (print / Save-as-PDF), every block renders fully expanded and
// thinking blocks are omitted. Read by the leaf blocks via context.
const PrintContext = createContext(false)

function ToolCallBlock({ block }: { block: ContentBlock }) {
  const printing = useContext(PrintContext)
  const [expanded, setExpanded] = useState(false)
  // In print, keep bulky inputs collapsed to their preview to stay compact.
  const open = printing ? false : expanded
  const input = block.input ? JSON.stringify(block.input, null, 2) : ''
  const isLong = input.length > 200

  return (
    <div className="print-block print-tool mt-2 bg-overlay border border-line rounded-sm overflow-hidden font-mono text-xs">
      <div
        className="flex items-center gap-2 px-3 py-2 cursor-pointer select-none"
        onClick={() => isLong && setExpanded(!expanded)}
      >
        <span className="microlabel">tool</span>
        <span className="text-ink">{block.name}</span>
        {isLong && (
          <span className="ml-auto text-ink-faint text-xs no-print">{open ? '▼' : '▶'}</span>
        )}
      </div>
      {input && (!isLong || open) && (
        <pre className="px-3 py-2 text-ink-dim overflow-x-auto max-h-60 border-t border-line">
          {input}
        </pre>
      )}
      {isLong && !open && (
        <div className="px-3 py-1.5 text-ink-faint border-t border-line">
          {input.slice(0, 200)}…
        </div>
      )}
    </div>
  )
}

function ThinkingBlock({ block }: { block: ContentBlock }) {
  const forceExpanded = useContext(PrintContext)
  const [expanded, setExpanded] = useState(false)
  // Thinking is omitted from print / PDF output.
  if (forceExpanded) return null
  return (
    <div className="mt-2 text-xs">
      <button
        onClick={() => setExpanded(!expanded)}
        className="text-ink-faint hover:text-ink-dim flex items-center gap-1 transition-colors"
      >
        <span>{expanded ? '▼' : '▶'}</span>
        <span className="italic">thinking...</span>
      </button>
      {expanded && (
        <div className="mt-1 px-3 py-2 bg-overlay border border-line rounded-sm text-ink-faint italic">
          {block.thinking}
        </div>
      )}
    </div>
  )
}

function extractToolResultText(content: ContentBlock['content']): string {
  if (!content) return ''
  if (typeof content === 'string') return content
  return content
    .filter(b => b.type === 'text' && b.text)
    .map(b => b.text!)
    .join('\n')
}

function ToolResultBlock({ block }: { block: ContentBlock }) {
  const printing = useContext(PrintContext)
  const [expanded, setExpanded] = useState(false)
  // In print, collapse long results to their preview to keep the PDF short.
  const open = printing ? false : expanded
  const text = extractToolResultText(block.content)
  const isError = block.is_error
  const isEmpty = !text.trim()
  const isLong = text.length > 300

  return (
    <div className={`print-block mt-2 rounded-sm border overflow-hidden font-mono text-xs bg-overlay ${
      isError ? 'print-tool-error border-danger/25' : 'print-tool-result border-line'
    }`}>
      <div
        className="flex items-center gap-2 px-3 py-1.5 cursor-pointer select-none"
        onClick={() => !isEmpty && setExpanded(!expanded)}
      >
        <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${isError ? 'bg-danger' : 'bg-ok'}`} />
        <span className={isError ? 'text-danger' : 'text-ok'}>
          {isError ? 'error' : 'result'}
        </span>
        {isLong && (
          <span className="ml-auto text-ink-faint text-xs no-print">{open ? '▼' : '▶'}</span>
        )}
      </div>
      {!isEmpty && (open || !isLong) && (
        <pre className={`px-3 py-2 overflow-x-auto max-h-96 whitespace-pre-wrap break-words border-t border-line ${
          isError ? 'text-danger/80' : 'text-ink-dim'
        }`}>
          {text}
        </pre>
      )}
      {!isEmpty && isLong && !open && (
        <pre className={`px-3 py-2 whitespace-pre-wrap break-words border-t border-line ${
          isError ? 'text-danger/80' : 'text-ink-faint'
        }`}>
          {text.slice(0, 300)}
          <span className="text-ink-faint">…</span>
        </pre>
      )}
    </div>
  )
}

// Slash commands are stored as XML-ish tags in the user message text, e.g.
//   <command-name>/clear</command-name>
//   <command-message>clear</command-message>
//   <command-args>...</command-args>
// Parse them out so we can render a tidy command chip instead of raw markup.
function tag(text: string, name: string): string | null {
  const m = text.match(new RegExp(`<${name}>([\\s\\S]*?)</${name}>`))
  return m ? m[1].trim() : null
}

function parseCommand(text: string): { name: string; args: string } | null {
  const name = tag(text, 'command-name')
  if (!name) return null
  return { name: name.replace(/^\/*/, '/'), args: tag(text, 'command-args') ?? '' }
}

function CommandChip({ name, args }: { name: string; args: string }) {
  return (
    <div className="print-cmd inline-flex flex-wrap items-baseline gap-x-2 gap-y-1 max-w-full px-2.5 py-1.5 rounded-sm bg-claude/10 border border-claude/25 text-sm">
      <span className="font-mono text-claude">{name}</span>
      {args && <span className="text-ink-dim break-words min-w-0">{args}</span>}
    </div>
  )
}

// Harness-injected user messages (caveats, command stdout, system reminders)
// aren't real prompts — render them de-emphasized with the XML wrapper stripped.
const HARNESS_TAG = /^\s*<(local-command-caveat|local-command-stdout|system-reminder)>([\s\S]*?)<\/\1>\s*$/

// Render one user/assistant text string, upgrading slash-command markup to a chip.
function renderText(text: string | undefined, key: React.Key): React.ReactNode {
  if (!text) return null
  const harness = text.match(HARNESS_TAG)
  if (harness) {
    return (
      <p key={key} className="text-ink-faint text-xs font-mono whitespace-pre-wrap leading-relaxed">
        {harness[2].trim() || '(no output)'}
      </p>
    )
  }
  const cmd = parseCommand(text)
  if (cmd) {
    // Drop the command tags; keep any surrounding prose the user included.
    const rest = text
      .replace(/<command-(name|message|args)>[\s\S]*?<\/command-\1>/g, '')
      .trim()
    return (
      <div key={key} className="space-y-2">
        <CommandChip name={cmd.name} args={cmd.args} />
        {rest && <p className="text-ink-dim text-sm whitespace-pre-wrap leading-relaxed">{rest}</p>}
      </div>
    )
  }
  return (
    <p key={key} className="text-ink-dim text-sm whitespace-pre-wrap leading-relaxed">
      {text}
    </p>
  )
}

function renderContent(content: ContentBlock[] | string | undefined): React.ReactNode {
  if (!content) return null

  if (typeof content === 'string') {
    return renderText(content, 'str')
  }

  return (
    <>
      {content.map((block, i) => {
        if (block.type === 'text') {
          return renderText(block.text, i)
        }
        if (block.type === 'thinking') {
          return <ThinkingBlock key={i} block={block} />
        }
        if (block.type === 'tool_use') {
          return <ToolCallBlock key={i} block={block} />
        }
        if (block.type === 'tool_result') {
          return <ToolResultBlock key={i} block={block} />
        }
        return null
      })}
    </>
  )
}

interface ConversationViewProps {
  entries: SessionEntry[]
  /** Render every block fully expanded (thinking omitted) — used for print / PDF. */
  forceExpanded?: boolean
}

export default function ConversationView({ entries, forceExpanded = false }: ConversationViewProps) {
  const turns = entries.filter(e => e.type === 'user' || e.type === 'assistant')

  return (
    <PrintContext.Provider value={forceExpanded}>
    <div className="space-y-1">
      {turns.map((entry, i) => {
        const isUser = entry.type === 'user'
        const usage = entry.message?.usage
        const model = entry.message?.model

        return (
          <div
            key={entry.uuid ? `${entry.uuid}-${i}` : i}
            className={`print-block px-4 py-4 border-l-2 ${
              isUser ? 'print-turn-user border-line' : 'print-turn-assistant border-claude/50'
            }`}
          >
            {/* Header */}
            <div className="flex items-center gap-3 mb-2">
              <span className={`microlabel ${isUser ? '' : 'text-claude'}`}>
                {!isUser ? 'Claude' : entry.origin?.kind === 'peer' ? 'Agent' : isInjected(entry) ? 'System' : 'You'}
              </span>
              {model && model !== '<synthetic>' && (
                <span className="text-xs text-ink-faint font-mono">
                  {model.replace('claude-', '').replace(/-\d+$/, '')}
                </span>
              )}
              <span className="ml-auto flex items-center gap-3">
                {usage && (
                  <span className="text-xs text-ink-faint font-mono tabular-nums">
                    ↑{formatNumber(usage.input_tokens)} ↓{formatNumber(usage.output_tokens)}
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
              {renderContent(entry.message?.content)}
            </div>
          </div>
        )
      })}
    </div>
    </PrintContext.Provider>
  )
}
