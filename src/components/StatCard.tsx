interface StatCardProps {
  label: string
  value: string | number
  sub?: string
  accent?: boolean
  icon?: React.ReactNode
}

export default function StatCard({ label, value, sub }: StatCardProps) {
  return (
    <div className="card p-5">
      <p className="microlabel">{label}</p>
      <p className="mt-3 font-mono text-2xl text-ink tabular-nums leading-none">{value}</p>
      {sub && <p className="mt-2.5 text-xs text-ink-faint font-mono truncate" title={sub}>{sub}</p>}
    </div>
  )
}
