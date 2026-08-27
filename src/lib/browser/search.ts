/**
 * Shared conversation-search helpers used by both the Claude and Codex parsers.
 * Kept parser-agnostic: callers extract the searchable text, this handles the
 * substring matching and context-window snippet building.
 */

// Characters that count as "separators" between query words. A query token gap
// matches any run of these (or none), so "dark mode" finds dark-mode, dark_mode,
// dark.mode, darkmode, and darkMode.
const SEP = '[\\s._/\\\\-]*'

/**
 * Turn a search query into a separator-insensitive, case-insensitive matcher.
 * Splits the query into word tokens and joins them with a flexible separator,
 * so punctuation/spacing differences between query and text don't matter.
 * Returns null for an empty query. The RegExp is global — reset `lastIndex`
 * (or start fresh) before reusing it across strings.
 */
export function buildQueryRegex(query: string): RegExp | null {
  const tokens = query.trim().split(/[\s._/\\-]+/).filter(Boolean)
  if (tokens.length === 0) return null
  const pattern = tokens
    .map(t => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
    .join(SEP)
  return new RegExp(pattern, 'gi')
}

/** Build a trimmed context window around a match, with ellipses at cut edges. */
export function makeSnippet(text: string, matchIdx: number, matchLen: number, pad = 60): string {
  const start = Math.max(0, matchIdx - pad)
  const end = Math.min(text.length, matchIdx + matchLen + pad)
  let s = text.slice(start, end).replace(/\s+/g, ' ').trim()
  if (start > 0) s = '…' + s
  if (end < text.length) s = s + '…'
  return s
}
