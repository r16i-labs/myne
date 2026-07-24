// Chart palette — the only place Recharts colors come from.
// Keep in sync with the token hex comments in src/app/globals.css.
// See DESIGN.md.

export const chart = {
  /** Per-agent accent, matches --claude / --codex tokens */
  claude: '#faff69',
  codex: '#ff6ec7',

  /** Categorical series order for multi-series charts */
  series: ['#faff69', '#ff6ec7', '#7bdff2', '#ffa07a', '#b5e48c', '#c7a9ff', '#ff9b54', '#90e0ef'],

  /** Axis/tick text, matches --ink-faint */
  axis: '#6a6a6a',
  /** Gridlines, matches --line */
  grid: '#333333',
  /** Tooltip surface + border, match --overlay / --line-strong */
  tooltipBg: '#2a2a2a',
  tooltipBorder: '#474747',
  /** Tooltip text, matches --ink */
  tooltipText: '#f5f5f5',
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
