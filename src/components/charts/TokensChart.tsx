'use client'

import { useEffect, useState } from 'react'
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from 'recharts'
import type { DayStats } from '@/lib/types'
import { formatNumber } from '@/lib/utils'
import { chart } from '@/lib/theme'

interface TokensChartProps {
  data: DayStats[]
  days?: number
}

const TICK = { fontSize: 11, fill: chart.axis, fontFamily: 'var(--font-mono)' }

// Stacked bottom→top: cache reads dominate, so they sit at the base and the
// thin input/output bands ride on top where they stay legible.
const SERIES = [
  { key: 'cacheRead', name: 'Cache read', color: chart.series[2] },
  { key: 'cacheWrite', name: 'Cache write', color: chart.series[3] },
  { key: 'input', name: 'Input', color: chart.series[1] },
  { key: 'output', name: 'Output', color: chart.series[0] },
] as const

const CustomTooltip = ({ active, payload, label }: {
  active?: boolean
  payload?: Array<{ name: string; value: number; color: string }>
  label?: string
}) => {
  if (!active || !payload?.length) return null
  const total = payload.reduce((s, p) => s + (p.value || 0), 0)
  return (
    <div className="bg-overlay border border-line-strong rounded-sm px-3 py-2 text-xs font-mono">
      <p className="text-ink-faint mb-1">{label}</p>
      {payload.map(p => (
        <p key={p.name} style={{ color: p.color }}>
          {p.name}: <span className="tabular-nums">{formatNumber(p.value)}</span>
        </p>
      ))}
      <p className="text-ink mt-1 pt-1 border-t border-line">
        Total: <span className="tabular-nums">{formatNumber(total)}</span>
      </p>
    </div>
  )
}

export default function TokensChart({ data, days = 60 }: TokensChartProps) {
  const [mounted, setMounted] = useState(false)
  useEffect(() => setMounted(true), [])

  if (!mounted) {
    return <div className="h-72 bg-overlay/40 rounded-sm animate-pulse" />
  }

  const formatted = data.slice(-days).map(d => ({
    label: new Date(d.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
    input: d.inputTokens,
    output: d.outputTokens,
    cacheWrite: d.cacheCreationTokens,
    cacheRead: d.cacheReadTokens,
  }))

  return (
    <ResponsiveContainer width="100%" height={280}>
      <AreaChart data={formatted} margin={{ top: 4, right: 12, bottom: 0, left: 0 }}>
        <CartesianGrid stroke={chart.grid} vertical={false} />
        <XAxis
          dataKey="label"
          tick={TICK}
          axisLine={false}
          tickLine={false}
          interval="preserveStartEnd"
        />
        <YAxis
          tick={TICK}
          axisLine={false}
          tickLine={false}
          width={40}
          tickFormatter={v => formatNumber(v)}
        />
        <Tooltip content={<CustomTooltip />} cursor={{ stroke: chart.axis, strokeOpacity: 0.3, strokeWidth: 1 }} />
        <Legend itemSorter={null} wrapperStyle={{ fontSize: 11, color: chart.axis, fontFamily: 'var(--font-mono)', paddingTop: 8 }} />
        {SERIES.map(s => (
          <Area
            key={s.key}
            type="monotone"
            dataKey={s.key}
            name={s.name}
            stackId="tokens"
            stroke={s.color}
            strokeWidth={1.5}
            fill={s.color}
            fillOpacity={0.18}
            dot={false}
          />
        ))}
      </AreaChart>
    </ResponsiveContainer>
  )
}
