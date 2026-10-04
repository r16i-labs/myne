'use client'

import { useData, type HiddenAutomations } from '@/contexts/DataContext'
import { formatNumber } from '@/lib/utils'
import type { SessionOrigin } from '@/lib/types'

/** Marks sessions the user didn't start by hand. Renders nothing for interactive ones. */
export function OriginBadge({ origin }: { origin: SessionOrigin }) {
  if (origin === 'interactive') return null
  return (
    <span className="flex-shrink-0 font-mono text-[11px] px-1.5 py-0.5 rounded border bg-info/10 text-info border-info/25">
      {origin === 'scheduled' ? 'Scheduled' : origin === 'headless' ? 'Headless' : 'Subagent'}
    </span>
  )
}

/** Says what the "Include automations" toggle is hiding, so totals never shrink silently. */
export function HiddenAutomationsNote({ hidden }: { hidden?: HiddenAutomations }) {
  const { setIncludeAutomations } = useData()
  if (!hidden) return null
  return (
    <p className="text-xs text-ink-faint font-mono mt-1.5 tabular-nums">
      Hiding {hidden.runs} automated run{hidden.runs !== 1 ? 's' : ''} · {formatNumber(hidden.tokens)} tokens ·{' '}
      <button onClick={() => setIncludeAutomations(true)} className="text-ink-dim hover:text-ink hover:underline underline-offset-4">
        Include
      </button>
    </p>
  )
}
