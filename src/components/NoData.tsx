import Link from 'next/link'

interface Props {
  agent: 'claude' | 'codex'
  mode: 'checking' | 'local' | 'hosted'
  error: string | null
}

export default function NoData({ agent, mode, error }: Props) {
  return (
    <main className="min-h-screen grid place-items-center px-6">
      {mode === 'checking' ? (
        <div role="status" aria-label="Checking for Myne" className="w-5 h-5 border border-ink-dim border-t-transparent rounded-full animate-spin" />
      ) : (
        <div className="text-center space-y-4">
          <p className="microlabel">{agent === 'claude' ? 'Claude Code' : 'Codex'}</p>
          {mode === 'hosted' ? (
            <p>Myne runs on your computer. Run <code className="font-mono text-claude whitespace-nowrap">npx @r16i-labs/myne</code> in your terminal.</p>
          ) : (
            <p>{error ?? <>No <code className="font-mono">~/.{agent}</code> folder found in your home folder.</>}</p>
          )}
          <Link href="/" className="inline-block text-sm text-ink-dim hover:text-ink">← Back to Myne</Link>
        </div>
      )}
    </main>
  )
}
