'use client'

import { useState } from 'react'
import type { SessionEntry, ContentBlock } from '@/lib/types'
import { formatNumber } from '@/lib/utils'

function ToolCallBlock({ block }: { block: ContentBlock }) {
  const [expanded, setExpanded] = useState(false)
  const input = block.input ? JSON.stringify(block.input, null, 2) : ''
  const isLong = input.length > 200

  return (
    <div className="mt-2 rounded-lg border border-slate-700/60 overflow-hidden text-xs">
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
          <span className="ml-auto text-slate-500 text-xs">{expanded ? '▲' : '▼'}</span>
        )}
      </div>
      {input && (!isLong || expanded) && (
        <pre className="px-3 py-2 text-slate-400 overflow-x-auto max-h-60 bg-slate-900/50">
          {input}
        </pre>
      )}
      {isLong && !expanded && (
        <div className="px-3 py-1.5 text-slate-600 bg-slate-900/50">
          {input.slice(0, 200)}…
        </div>
      )}
    </div>
  )
}

function ThinkingBlock({ block }: { block: ContentBlock }) {
  const [expanded, setExpanded] = useState(false)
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

function renderContent(content: ContentBlock[] | string | undefined): React.ReactNode {
  if (!content) return null

  if (typeof content === 'string') {
    return <p className="text-slate-300 text-sm whitespace-pre-wrap">{content}</p>
  }

  return (
    <>
      {content.map((block, i) => {
        if (block.type === 'text') {
          return (
            <p key={i} className="text-slate-300 text-sm whitespace-pre-wrap leading-relaxed">
              {block.text}
            </p>
          )
        }
        if (block.type === 'thinking') {
          return <ThinkingBlock key={i} block={block} />
        }
        if (block.type === 'tool_use') {
          return <ToolCallBlock key={i} block={block} />
        }
        if (block.type === 'tool_result') {
          return (
            <div key={i} className="mt-2 text-xs px-3 py-2 bg-green-950/30 border border-green-900/40 rounded text-green-400/80 font-mono">
              [tool result]
            </div>
          )
        }
        return null
      })}
    </>
  )
}

interface ConversationViewProps {
  entries: SessionEntry[]
}

export default function ConversationView({ entries }: ConversationViewProps) {
  const turns = entries.filter(e => e.type === 'user' || e.type === 'assistant')

  return (
    <div className="space-y-1">
      {turns.map((entry, i) => {
        const isUser = entry.type === 'user'
        const usage = entry.message?.usage
        const model = entry.message?.model

        return (
          <div
            key={entry.uuid || i}
            className={`flex gap-3 px-4 py-4 rounded-xl ${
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
                {usage && (
                  <span className="text-xs text-slate-600 tabular-nums ml-auto">
                    ↑{formatNumber(usage.input_tokens)} ↓{formatNumber(usage.output_tokens)}
                  </span>
                )}
              </div>
              {renderContent(entry.message?.content)}
            </div>
          </div>
        )
      })}
    </div>
  )
}
