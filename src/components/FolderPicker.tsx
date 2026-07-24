'use client'

interface FolderPickerProps {
  agent: 'claude' | 'codex'
  onConnect: () => void
  loading: boolean
  error: string | null
  fsSupported: boolean
}

const KBD_CLASS = 'font-mono text-[11px] border border-line rounded px-1.5 py-0.5 bg-overlay text-ink'

export default function FolderPicker({ agent, onConnect, loading, error, fsSupported }: FolderPickerProps) {
  const isClaude = agent === 'claude'
  const folderPath = isClaude ? '~/.claude' : '~/.codex'
  const agentName = isClaude ? 'Claude Code' : 'Codex CLI'

  // Full literals — Tailwind JIT cannot see interpolated class names.
  const accentText = isClaude ? 'text-claude' : 'text-codex'
  const btnAccent = isClaude
    ? 'border-claude/40 text-claude hover:border-claude/70'
    : 'border-codex/40 text-codex hover:border-codex/70'

  if (!fsSupported) {
    return (
      <div className="min-h-screen bg-canvas flex items-center justify-center p-8">
        <div className="max-w-md text-center">
          <p className="microlabel mb-4 text-danger">Browser not supported</p>
          <h2 className="font-display text-2xl text-ink mb-3">
            Myne needs the File System Access API.
          </h2>
          <p className="text-sm text-ink-dim">
            Please use Chrome 86+ or Edge 86+.
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-canvas flex items-center justify-center p-8">
      <div className="max-w-md w-full text-center">
        <p className="microlabel mb-5">{isClaude ? 'Anthropic · Claude Code' : 'OpenAI · Codex'}</p>
        <h2 className="font-display text-3xl text-ink mb-4">Connect {agentName}</h2>
        <p className="text-sm text-ink-dim leading-relaxed mb-8">
          Grant read access to your{' '}
          <code className={`font-mono text-xs px-1.5 py-0.5 rounded border border-line bg-overlay ${accentText}`}>
            {folderPath}
          </code>{' '}
          folder. Your data stays on your device — nothing is uploaded.
        </p>

        {/* Hidden folder tips */}
        <div className="card px-5 py-4 mb-8 text-left space-y-2.5">
          <p className="microlabel">Can&apos;t see the folder? It&apos;s hidden.</p>
          <div className="space-y-2 text-xs text-ink-faint leading-relaxed">
            <p>
              <span className="text-ink-dim font-medium">macOS</span>
              {' — '}in the picker, press{' '}
              <kbd className={KBD_CLASS}>⌘</kbd>
              {' '}<kbd className={KBD_CLASS}>⇧</kbd>
              {' '}<kbd className={KBD_CLASS}>.</kbd>
              {' '}to reveal hidden folders.
            </p>
            <p>
              <span className="text-ink-dim font-medium">Windows</span>
              {' — '}in the picker&apos;s address bar, type the full path:{' '}
              <code className="font-mono text-[11px] text-ink-dim">
                {isClaude ? '%USERPROFILE%\\.claude' : '%USERPROFILE%\\.codex'}
              </code>
              {' '}and press Enter.
            </p>
          </div>
        </div>

        <button
          onClick={onConnect}
          disabled={loading}
          className={`w-full flex items-center justify-center gap-3 border bg-overlay px-4 py-2 rounded text-sm transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${btnAccent}`}
        >
          {loading ? (
            <>
              <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
              Loading your data…
            </>
          ) : (
            <>
              <svg className="w-4 h-4 text-ink-faint" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z" />
              </svg>
              Open {folderPath}
            </>
          )}
        </button>

        {error && (
          <div className="mt-4 px-4 py-3 bg-danger/10 border border-danger/25 rounded text-left">
            <p className="text-xs text-danger">{error}</p>
          </div>
        )}

        <p className="mt-6 text-xs text-ink-faint">
          A folder picker will appear. Navigate to your home directory and select the{' '}
          <code className="font-mono">{folderPath.replace('~/', '')}</code> folder.
        </p>
      </div>
    </div>
  )
}
