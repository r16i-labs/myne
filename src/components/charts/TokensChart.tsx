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

const CustomTooltip = ({ active, payload, label }: {
  active?: boolean
  payload?: Array<{ name: string; value: number; color: string }>
  label?: string
}) => {
  if (!active || !payload?.length) return null
  return (
    <div className="bg-overlay border border-line-strong rounded px-3 py-2 text-xs font-mono">
      <p className="text-ink-faint mb-1">{label}</p>
      {payload.map(p => (
        <p key={p.name} style={{ color: p.color }}>
          {p.name}: <span className="tabular-nums">{formatNumber(p.value)}</span>
        </p>
      ))}
    </div>
  )
}

export default function TokensChart({ data, days = 60 }: TokensChartProps) {
  const [mounted, setMounted] = useState(false)
  useEffect(() => setMounted(true), [])

  if (!mounted) {
    return <div className="h-72 bg-overlay/40 rounded animate-pulse" />
  }

  const formatted = data.slice(-days).map(d => ({
    ...d,
    label: new Date(d.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
    input: d.inputTokens,
    output: d.outputTokens,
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
        <Legend wrapperStyle={{ fontSize: 11, color: chart.axis, fontFamily: 'var(--font-mono)', paddingTop: 8 }} />
        <Area
          type="monotone"
          dataKey="input"
          name="Input tokens"
          stroke={chart.series[0]}
          strokeWidth={2}
          fill={chart.series[0]}
          fillOpacity={0.12}
          dot={false}
        />
        <Area
          type="monotone"
          dataKey="output"
          name="Output tokens"
          stroke={chart.series[1]}
          strokeWidth={2}
          fill={chart.series[1]}
          fillOpacity={0.12}
          dot={false}
        />
      </AreaChart>
    </ResponsiveContainer>
  )
}
