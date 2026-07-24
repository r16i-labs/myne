// Chart palette — the only place Recharts colors come from.
// Keep in sync with the token hex comments in src/app/globals.css.
// See DESIGN.md.

export const chart = {
  /** Per-agent accent, matches --claude / --codex tokens */
  claude: '#e7b85b',
  codex: '#6aa7ff',

  /** Categorical series order for multi-series charts */
  series: ['#e7b85b', '#6aa7ff', '#65c7d2', '#f0a868', '#59d499', '#a78bfa', '#d77f62', '#82b6c9'],

  /** Axis/tick text, matches --ink-faint */
  axis: '#848e9a',
  /** Gridlines, matches --line */
  grid: '#252b33',
  /** Tooltip surface + border, match --overlay / --line-strong */
  tooltipBg: '#171c22',
  tooltipBorder: '#38424e',
  /** Tooltip text, matches --ink */
  tooltipText: '#f2f4f6',
} as const

/** Recharts <Tooltip contentStyle> shared by every chart. */
export const tooltipStyle = {
  backgroundColor: chart.tooltipBg,
  border: `1px solid ${chart.tooltipBorder}`,
  borderRadius: 4,
  color: chart.tooltipText,
  fontSize: 12,
  fontFamily: 'var(--font-mono)',
} as const
