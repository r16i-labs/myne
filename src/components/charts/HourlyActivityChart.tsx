'use client'

import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, Cell,
} from 'recharts'
import { formatNumber } from '@/lib/utils'

// 6 am → 5 am wrap-around order
const HOUR_ORDER = Array.from({ length: 24 }, (_, i) => (i + 6) % 24)

function formatHourLabel(hour: number): string {
  if (hour === 0)  return '12am'
  if (hour === 12) return '12pm'
  return hour < 12 ? `${hour}am` : `${hour - 12}pm`
}

interface Props {
  data: Array<{ hour: number; count: number }>
  accentColor?: string
}

export default function HourlyActivityChart({ data, accentColor = '#3b82f6' }: Props) {
  const countByHour: Record<number, number> = {}
  for (const d of data) countByHour[d.hour] = d.count

  const chartData = HOUR_ORDER.map(hour => ({
    hour,
    label: formatHourLabel(hour),
    count: countByHour[hour] ?? 0,
  }))

  const maxCount = Math.max(...chartData.map(d => d.count), 1)

  return (
    <ResponsiveContainer width="100%" height={160}>
      <BarChart data={chartData} margin={{ top: 4, right: 8, bottom: 0, left: 0 }} barSize={9}>
        <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" vertical={false} />
        <XAxis
          dataKey="label"
          tick={{ fontSize: 10, fill: '#64748b' }}
          axisLine={false}
          tickLine={false}
          interval={2}
        />
        <YAxis
          tick={{ fontSize: 10, fill: '#64748b' }}
          axisLine={false}
          tickLine={false}
          width={28}
          tickFormatter={(v: number) => formatNumber(v)}
        />
        <Tooltip
          cursor={{ fill: 'rgba(148,163,184,0.04)' }}
          content={({ active, payload }) => {
            if (!active || !payload?.length) return null
            const d = payload[0].payload as { label: string; count: number }
            return (
              <div className="bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-xs shadow-lg">
                <p className="text-slate-400 mb-0.5">{d.label}</p>
                <p className="text-slate-200 font-semibold tabular-nums">{d.count} sessions</p>
              </div>
            )
          }}
        />
        <Bar dataKey="count" radius={[2, 2, 0, 0]}>
          {chartData.map(entry => (
            <Cell
              key={entry.hour}
              fill={accentColor}
              fillOpacity={entry.count === 0 ? 0.08 : 0.25 + (entry.count / maxCount) * 0.65}
            />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  )
}
