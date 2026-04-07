'use client'

import {
  ComposedChart, Bar, Line, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer,
} from 'recharts'
import { formatNumber } from '@/lib/utils'

interface Props {
  data: Array<{ date: string; sessions: number; tokens: number }>
}

export default function CodexActivityChart({ data }: Props) {
  if (!data || data.length === 0) {
    return <div className="h-40 flex items-center justify-center text-xs text-slate-600">No activity data</div>
  }

  const maxTokens = Math.max(...data.map(d => d.tokens), 1)

  return (
    <ResponsiveContainer width="100%" height={160}>
      <ComposedChart data={data} margin={{ top: 4, right: 24, bottom: 0, left: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" vertical={false} />
        <XAxis
          dataKey="date"
          tick={{ fontSize: 10, fill: '#64748b' }}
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
          tick={{ fontSize: 10, fill: '#64748b' }}
          axisLine={false}
          tickLine={false}
          width={24}
        />
        <YAxis
          yAxisId="tokens"
          orientation="right"
          tick={{ fontSize: 10, fill: '#64748b' }}
          axisLine={false}
          tickLine={false}
          width={40}
          tickFormatter={v => formatNumber(v)}
          domain={[0, maxTokens * 1.1]}
        />
        <Tooltip
          content={({ active, payload, label }) => {
            if (!active || !payload?.length) return null
            return (
              <div className="bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-xs shadow-lg">
                <p className="text-slate-400 mb-1">{label}</p>
                {payload.map(p => (
                  <p key={p.name} className="text-slate-200">
                    {p.name === 'sessions'
                      ? `${p.value} sessions`
                      : `${formatNumber(p.value as number)} tokens`}
                  </p>
                ))}
              </div>
            )
          }}
        />
        <Bar yAxisId="sessions" dataKey="sessions" fill="#10b981" fillOpacity={0.7} radius={[2, 2, 0, 0]} maxBarSize={16} />
        <Line yAxisId="tokens" dataKey="tokens" stroke="#6ee7b7" strokeWidth={1.5} dot={false} />
      </ComposedChart>
    </ResponsiveContainer>
  )
}
