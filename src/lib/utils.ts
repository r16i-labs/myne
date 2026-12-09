export function formatNumber(n: number | null | undefined): string {
  if (n == null) return '0'
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`
  return n.toString()
}

export function formatDuration(ms: number): string {
  if (ms < 1000) return '<1s'
  const secs = Math.floor(ms / 1000)
  if (secs < 60) return `${secs}s`
  const mins = Math.floor(secs / 60)
  if (mins < 60) return `${mins}m ${secs % 60}s`
  const hours = Math.floor(mins / 60)
  return `${hours}h ${mins % 60}m`
}

export function formatDate(iso: string): string {
  if (!iso || iso === new Date(0).toISOString()) return '—'
  const d = new Date(iso)
  return d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

export function formatDateTime(iso: string): string {
  if (!iso || iso === new Date(0).toISOString()) return '—'
  const d = new Date(iso)
  return d.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export function formatRelativeTime(iso: string): string {
  if (!iso) return '—'
  const now = Date.now()
  const then = new Date(iso).getTime()
  const diffMs = now - then

  const minutes = Math.floor(diffMs / 60_000)
  const hours = Math.floor(minutes / 60)
  const days = Math.floor(hours / 24)

  if (minutes < 1) return 'just now'
  if (minutes < 60) return `${minutes}m ago`
  if (hours < 24) return `${hours}h ago`
  if (days < 7) return `${days}d ago`
  return formatDate(iso)
}

export function shortModelName(model: string): string {
  if (!model || model === 'unknown') return 'unknown'
  if (model.includes('opus')) return 'Opus'
  if (model.includes('sonnet')) return 'Sonnet'
  if (model.includes('haiku')) return 'Haiku'
  if (model.includes('fable')) return 'Fable'
  return model.split('-').slice(0, 2).join('-')
}

/** Tailwind classes for a model badge, colored by family. Tokens per DESIGN.md. */
export function modelBadgeClass(model: string): string {
  if (model.includes('opus')) return 'bg-cowork/10 text-cowork border-cowork/25'
  if (model.includes('sonnet')) return 'bg-info/10 text-info border-info/25'
  if (model.includes('fable')) return 'bg-warn/10 text-warn border-warn/25'
  if (model.includes('haiku')) return 'bg-ok/10 text-ok border-ok/25'
  return 'bg-overlay text-ink-dim border-line-strong'
}

/** Tailwind classes for a badge naming the app a session ran in. */
export function appBadgeClass(entrypoint: string): string {
  if (entrypoint === 'cli') return 'bg-codex/10 text-codex border-codex/25'
  if (entrypoint === 'claude-desktop') return 'bg-claude/10 text-claude border-claude/25'
  if (entrypoint === 'cowork') return 'bg-cowork/10 text-cowork border-cowork/25'
  return 'bg-overlay text-ink-dim border-line-strong'
}

export function projectDisplayName(projectPath: string): string {
  if (!projectPath) return 'unknown'
  const parts = projectPath.split('/').filter(Boolean)
  // Show last 2 path segments
  return parts.slice(-2).join('/')
}
