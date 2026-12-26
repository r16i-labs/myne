'use client'

import {
  ComposedChart, Bar, Line, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer,
} from 'recharts'
import { formatNumber } from '@/lib/utils'
import { chart } from '@/lib/theme'

interface Props {
  data: Array<{ date: string; sessions: number; tokens: number }>
}

const TICK = { fontSize: 11, fill: chart.axis, fontFamily: 'var(--font-mono)' }

export default function CodexActivityChart({ data }: Props) {
  if (!data || data.length === 0) {
    return <div className="h-40 flex items-center justify-center text-xs text-ink-faint font-mono">No activity data</div>
  }

  const maxTokens = Math.max(...data.map(d => d.tokens), 1)

  return (
    <ResponsiveContainer width="100%" height={160}>
      <ComposedChart data={data} margin={{ top: 4, right: 24, bottom: 0, left: 0 }}>
        <CartesianGrid stroke={chart.grid} vertical={false} />
        <XAxis
          dataKey="date"
          tick={TICK}
          axisLine={false}
          tickLine={false}
          tickFormatter={v => {
            const d = new Date(v + 'T00:00:00')
            return `${d.getMonth() + 1}/${d.getDate()}`
          }}
          interval={Math.max(0, Math.floor(data.length / 6) - 1)}
        />
        <YAxis
          yAxisId="sessions"
          orientation="left"
          tick={TICK}
          axisLine={false}
          tickLine={false}
          width={24}
        />
        <YAxis
          yAxisId="tokens"
          orientation="right"
          tick={TICK}
          axisLine={false}
          tickLine={false}
          width={40}
          tickFormatter={v => formatNumber(v)}
          domain={[0, maxTokens * 1.1]}
        />
        <Tooltip
          cursor={{ fill: chart.grid, fillOpacity: 0.35 }}
          content={({ active, payload, label }) => {
            if (!active || !payload?.length) return null
            return (
              <div className="bg-overlay border border-line-strong rounded-sm px-3 py-2 text-xs font-mono">
                <p className="text-ink-faint mb-1">{label}</p>
                {payload.map(p => (
                  <p key={p.name} className="text-ink tabular-nums">
                    {p.name === 'sessions'
                      ? `${p.value} sessions`
                      : `${formatNumber(p.value as number)} tokens`}
                  </p>
                ))}
              </div>
            )
          }}
        />
        <Bar yAxisId="sessions" dataKey="sessions" fill={chart.codex} fillOpacity={0.9} radius={[2, 2, 0, 0]} maxBarSize={16} isAnimationActive animationDuration={850} animationEasing="ease-out" />
        <Line yAxisId="tokens" dataKey="tokens" stroke={chart.series[1]} strokeWidth={1.5} dot={false} isAnimationActive animationDuration={1050} animationEasing="ease-out" />
      </ComposedChart>
    </ResponsiveContainer>
  )
}
