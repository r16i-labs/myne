// Chart palette — the only place Recharts colors come from.
// Keep in sync with the token hex comments in src/app/globals.css.
// See DESIGN.md.

export const chart = {
  /** Per-agent accent, matches --claude / --codex tokens */
  claude: '#d97757',
  codex: '#8aab6f',

  /** Categorical series order for multi-series charts */
  series: ['#d97757', '#d9b45c', '#8aab6f', '#7d9bb8', '#a493c9', '#b8867a'],

  /** Axis/tick text, matches --ink-faint */
  axis: '#7a7162',
  /** Gridlines, matches --line */
  grid: '#2d2821',
  /** Tooltip surface + border, match --overlay / --line-strong */
  tooltipBg: '#26221c',
  tooltipBorder: '#423a2f',
  /** Tooltip text, matches --ink */
  tooltipText: '#eae4d8',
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
