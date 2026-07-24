'use client'

import { createContext, useContext, useState } from 'react'
import type { SessionEntry, ContentBlock } from '@/lib/types'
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
    <div className="print-block mt-2 rounded-lg border border-slate-700/60 overflow-hidden text-xs">
      <div
        className="flex items-center gap-2 px-3 py-2 bg-slate-800/80 cursor-pointer select-none"
        onClick={() => isLong && setExpanded(!expanded)}
      >
        <svg className="w-3.5 h-3.5 text-amber-400 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
        </svg>
        <span className="font-mono font-semibold text-amber-300">{block.name}</span>
        {isLong && (
          <span className="ml-auto text-slate-500 text-xs no-print">{open ? '▼' : '▶'}</span>
        )}
      </div>
      {input && (!isLong || open) && (
        <pre className="px-3 py-2 text-slate-400 overflow-x-auto max-h-60 bg-slate-900/50">
          {input}
        </pre>
      )}
      {isLong && !open && (
        <div className="px-3 py-1.5 text-slate-600 bg-slate-900/50">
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
        className="text-slate-600 hover:text-slate-500 flex items-center gap-1"
      >
        <span>{expanded ? '▼' : '▶'}</span>
        <span className="italic">thinking...</span>
      </button>
      {expanded && (
        <div className="mt-1 px-3 py-2 bg-slate-900/30 border border-slate-800 rounded text-slate-500 italic">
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
    <div className={`print-block mt-2 rounded-lg border overflow-hidden text-xs ${
      isError
        ? 'border-red-900/50 bg-red-950/20'
        : 'border-green-900/40 bg-green-950/20'
    }`}>
      <div
        className={`flex items-center gap-2 px-3 py-1.5 cursor-pointer select-none ${
          isError ? 'bg-red-950/30' : 'bg-green-950/30'
        }`}
        onClick={() => !isEmpty && setExpanded(!expanded)}
      >
        <svg className={`w-3 h-3 flex-shrink-0 ${isError ? 'text-red-400' : 'text-green-500'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
          {isError
            ? <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            : <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
          }
        </svg>
        <span className={`font-mono font-medium ${isError ? 'text-red-400' : 'text-green-400/80'}`}>
          {isError ? 'error' : 'result'}
        </span>
        {isLong && (
          <span className="ml-auto text-slate-600 text-xs no-print">{open ? '▼' : '▶'}</span>
        )}
      </div>
      {!isEmpty && (open || !isLong) && (
        <pre className={`px-3 py-2 overflow-x-auto max-h-96 font-mono whitespace-pre-wrap break-words ${
          isError ? 'text-red-300/80' : 'text-green-300/70'
        }`}>
          {text}
        </pre>
      )}
      {!isEmpty && isLong && !open && (
        <pre className={`px-3 py-2 font-mono whitespace-pre-wrap break-words ${
          isError ? 'text-red-300/80' : 'text-green-300/70'
        }`}>
          {text.slice(0, 300)}
          <span className="text-slate-600">…</span>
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
    <div className="inline-flex flex-wrap items-baseline gap-x-2 gap-y-1 max-w-full px-2.5 py-1.5 rounded-lg bg-blue-950/40 border border-blue-900/50 text-sm">
      <span className="font-mono font-semibold text-blue-300">{name}</span>
      {args && <span className="text-slate-300 break-words min-w-0">{args}</span>}
    </div>
  )
}

// Render one user/assistant text string, upgrading slash-command markup to a chip.
function renderText(text: string | undefined, key: React.Key): React.ReactNode {
  if (!text) return null
  const cmd = parseCommand(text)
  if (cmd) {
    // Drop the command tags; keep any surrounding prose the user included.
    const rest = text
      .replace(/<command-(name|message|args)>[\s\S]*?<\/command-\1>/g, '')
      .trim()
    return (
      <div key={key} className="space-y-2">
        <CommandChip name={cmd.name} args={cmd.args} />
        {rest && <p className="text-slate-300 text-sm whitespace-pre-wrap leading-relaxed">{rest}</p>}
      </div>
    )
  }
  return (
    <p key={key} className="text-slate-300 text-sm whitespace-pre-wrap leading-relaxed">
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
            className={`print-block flex gap-3 px-4 py-4 rounded-xl ${
              isUser
                ? 'bg-slate-800/60'
                : 'bg-transparent'
            }`}
          >
            {/* Avatar */}
            <div
              className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0 mt-0.5 ${
                isUser
                  ? 'bg-slate-600 text-slate-200'
                  : 'bg-blue-600 text-white'
              }`}
            >
              {isUser ? 'U' : 'C'}
            </div>

            {/* Content */}
            <div className="flex-1 min-w-0 overflow-hidden">
              <div className="flex items-center gap-3 mb-2">
                <span className={`text-xs font-semibold ${isUser ? 'text-slate-300' : 'text-blue-400'}`}>
                  {isUser ? 'You' : 'Claude'}
                </span>
                {model && (
                  <span className="text-xs text-slate-600 font-mono">
                    {model.replace('claude-', '').replace(/-\d+$/, '')}
                  </span>
                )}
                <span className="ml-auto flex items-center gap-3">
                  {usage && (
                    <span className="text-xs text-slate-600 tabular-nums">
                      ↑{formatNumber(usage.input_tokens)} ↓{formatNumber(usage.output_tokens)}
                    </span>
                  )}
                  {entry.timestamp && (
                    <span className="text-xs text-slate-600 tabular-nums">
                      {formatDateTime(entry.timestamp)}
                    </span>
                  )}
                </span>
              </div>
              {renderContent(entry.message?.content)}
            </div>
          </div>
        )
      })}
    </div>
    </PrintContext.Provider>
  )
}
