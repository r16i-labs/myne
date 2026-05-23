'use client'

interface FolderPickerProps {
  agent: 'claude' | 'codex'
  onConnect: () => void
  loading: boolean
  error: string | null
  fsSupported: boolean
}

export default function FolderPicker({ agent, onConnect, loading, error, fsSupported }: FolderPickerProps) {
  const isClaude = agent === 'claude'
  const folderPath = isClaude ? '~/.claude' : '~/.codex'
  const agentName = isClaude ? 'Claude Code' : 'Codex CLI'

  const iconBg = isClaude
    ? 'bg-blue-600/20 border-blue-700/40'
    : 'bg-green-600/20 border-green-700/40'
  const iconText = isClaude ? 'text-blue-400' : 'text-green-400'
  const codeStyle = isClaude
    ? 'text-blue-400 bg-blue-900/20'
    : 'text-green-400 bg-green-900/20'
  const btnClass = isClaude
    ? 'bg-blue-600 hover:bg-blue-500'
    : 'bg-green-600 hover:bg-green-500'

  if (!fsSupported) {
    return (
      <div className="min-h-screen flex items-center justify-center p-8">
        <div className="max-w-md text-center">
          <div className="w-12 h-12 rounded-xl bg-red-900/30 border border-red-800/40 flex items-center justify-center mx-auto mb-4">
            <svg className="w-6 h-6 text-red-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
            </svg>
          </div>
          <h2 className="text-lg font-semibold text-slate-100 mb-2">Browser not supported</h2>
          <p className="text-sm text-slate-400">
            Myne requires the File System Access API. Please use Chrome 86+ or Edge 86+.
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-8">
      <div className="max-w-sm w-full">
        <div className={`w-14 h-14 rounded-2xl border flex items-center justify-center mx-auto mb-6 ${iconBg}`}>
          {isClaude ? (
            <svg className={`w-7 h-7 ${iconText}`} fill="currentColor" viewBox="0 0 24 24">
              <path d="M12 2C6.477 2 2 6.477 2 12s4.477 10 10 10 10-4.477 10-10S17.523 2 12 2zm1 13h-2V7h2v8zm0-10h-2V3h2v2z"/>
            </svg>
          ) : (
            <svg className={`w-7 h-7 ${iconText}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 20l4-16m4 4l4 4-4 4M6 16l-4-4 4-4" />
            </svg>
          )}
        </div>

        <div className="text-center mb-8">
          <h2 className="text-xl font-semibold text-slate-100 mb-2">Connect {agentName}</h2>
          <p className="text-sm text-slate-400 leading-relaxed">
            Grant read access to your{' '}
            <code className={`font-mono text-xs px-1.5 py-0.5 rounded ${codeStyle}`}>
              {folderPath}
            </code>{' '}
            folder. Your data stays on your device — nothing is uploaded.
          </p>
        </div>

        {/* Hidden folder tips */}
        <div className="mb-6 rounded-xl border border-slate-700/60 bg-slate-800/50 px-4 py-3 space-y-2">
          <p className="text-xs font-medium text-slate-400 flex items-center gap-1.5">
            <svg className="w-3.5 h-3.5 text-slate-500 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            Can&apos;t see the folder? It&apos;s hidden.
          </p>
          <div className="space-y-1.5 text-xs text-slate-500">
            <p>
              <span className="text-slate-300 font-medium">macOS</span>
              {' — '}in the picker, press{' '}
              <kbd className="px-1.5 py-0.5 rounded bg-slate-700 text-slate-200 font-mono text-[11px]">⌘</kbd>
              {' '}<kbd className="px-1.5 py-0.5 rounded bg-slate-700 text-slate-200 font-mono text-[11px]">⇧</kbd>
              {' '}<kbd className="px-1.5 py-0.5 rounded bg-slate-700 text-slate-200 font-mono text-[11px]">.</kbd>
              {' '}to reveal hidden folders.
            </p>
            <p>
              <span className="text-slate-300 font-medium">Windows</span>
              {' — '}in the picker&apos;s address bar, type the full path:{' '}
              <code className="text-slate-400 font-mono text-[11px]">
                {isClaude ? '%USERPROFILE%\\.claude' : '%USERPROFILE%\\.codex'}
              </code>
              {' '}and press Enter.
            </p>
          </div>
        </div>

        <button
          onClick={onConnect}
          disabled={loading}
          className={`w-full flex items-center justify-center gap-3 px-5 py-3 rounded-xl font-medium text-sm transition-all text-white disabled:opacity-50 disabled:cursor-not-allowed ${btnClass}`}
        >
          {loading ? (
            <>
              <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
              Loading your data…
            </>
          ) : (
            <>
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z" />
              </svg>
              Open {folderPath}
            </>
          )}
        </button>

        {error && (
          <div className="mt-4 px-4 py-3 bg-red-900/30 border border-red-800/40 rounded-lg">
            <p className="text-xs text-red-400">{error}</p>
          </div>
        )}

        <p className="mt-6 text-xs text-slate-600 text-center">
          A folder picker will appear. Navigate to your home directory and select the{' '}
          <code className="font-mono">{folderPath.replace('~/', '')}</code> folder.
        </p>
      </div>
    </div>
  )
}
