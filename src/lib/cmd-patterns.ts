/**
 * Shared shell command normalization and classification utilities.
 * Used by both Claude (Bash tool) and Codex (exec_command / shell / shell_command tools).
 */
import path from 'path'

export function classifyCommand(baseCmd: string, parts: string[]): string {
  const args = parts.slice(1)
  if (baseCmd === 'sed') {
    const hasInplace = args.some(a => a === '-i' || a.startsWith('-i'))
    return hasInplace ? 'text-transform' : 'file-read'
  }
  if (['cat', 'head', 'tail', 'nl', 'more', 'less', 'bat', 'view', 'tee'].includes(baseCmd))
    return 'file-read'
  if (['rg', 'grep', 'find', 'ag', 'fzf', 'locate', 'fd'].includes(baseCmd))
    return 'search'
  if (baseCmd === 'git') return 'git'
  if (['npm', 'npx', 'pip', 'pip3', 'yarn', 'pnpm', 'cargo', 'brew', 'apt', 'apt-get'].includes(baseCmd))
    return 'package'
  if (['python', 'python3', 'node', 'bash', 'sh', 'zsh', 'ruby', 'perl', 'deno', 'ts-node', 'tsx', 'bun'].includes(baseCmd))
    return 'script'
  if (['make', 'cmake', 'ninja', 'mvn', 'gradle', 'tsc', 'webpack', 'vite', 'jest', 'pytest', 'mocha', 'go'].includes(baseCmd))
    return 'build'
  if (['awk', 'cut', 'sort', 'uniq', 'tr', 'xargs', 'wc', 'diff', 'patch', 'jq'].includes(baseCmd))
    return 'text-transform'
  return 'other'
}

/**
 * For multiline Bash inputs (Claude), pick the first meaningful line —
 * skipping comments and pure variable-assignment lines.
 */
export function extractRepresentativeLine(multiline: string): string {
  const lines = multiline.split('\n')
  for (const line of lines) {
    const t = line.trim()
    if (!t) continue
    if (t.startsWith('#')) continue
    // Skip pure variable assignments: VAR=... or export VAR=...
    if (/^(?:export\s+)?[A-Za-z_][A-Za-z0-9_]*=/.test(t)) continue
    return t
  }
  // Fall back to first non-empty line
  return lines.find(l => l.trim()) ?? multiline
}

export function normalizeCommand(raw: string): {
  baseCmd: string
  subCmd: string | null
  args: string
  category: string
} | null {
  let cmd = raw.trim()
  if (!cmd) return null

  // 1. Strip shell wrapper: /bin/zsh -lc "cmd", bash -c 'cmd', etc.
  const shellWrapperRe = /^(?:\/(?:bin|usr\/bin)\/)?(?:zsh|bash|sh)\s+(?:-[a-zA-Z]+\s+)*['"](.+)['"]\s*$/
  const shellMatch = cmd.match(shellWrapperRe)
  if (shellMatch) {
    cmd = shellMatch[1].trim()
  }

  // 2. Strip env var prefix: PYTHONPATH=/foo BAR=baz cmd args
  cmd = cmd.replace(/^(?:[A-Z_][A-Z0-9_]*=[^\s]*\s+)+/, '')

  // 3. Handle cd /path && actual-cmd
  const cdMatch = cmd.match(/^cd\s+\S+\s*&&\s*(.+)$/)
  if (cdMatch) {
    cmd = cdMatch[1].trim()
    cmd = cmd.replace(/^(?:[A-Z_][A-Z0-9_]*=[^\s]*\s+)+/, '')
  }

  // 4. Strip inline heredoc suffix (python3 - <<'PY' ...)
  cmd = cmd.replace(/\s+<<['"]?[A-Z]+['"]?[\s\S]*$/, '').trim()

  const parts = cmd.split(/\s+/).filter(Boolean)
  if (!parts[0]) return null

  // basename handles full paths like /usr/bin/python3
  const baseCmd = path.basename(parts[0])
  if (!baseCmd) return null

  // subCmd for compound tools: git diff, npm install, etc.
  let subCmd: string | null = null
  const compoundCmds = ['git', 'npm', 'npx', 'pip', 'pip3', 'yarn', 'pnpm', 'cargo', 'docker', 'kubectl', 'aws', 'go']
  if (compoundCmds.includes(baseCmd) && parts.length > 1 && !parts[1].startsWith('-')) {
    subCmd = parts[1]
  }

  const category = classifyCommand(baseCmd, parts)
  const argStr = parts.slice(1).join(' ')
  const exampleArgs = argStr.length > 60 ? argStr.substring(0, 57) + '…' : argStr

  return { baseCmd, subCmd, args: exampleArgs, category }
}
