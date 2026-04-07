import Link from 'next/link'

export default function LandingPage() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-8">
      {/* Header */}
      <div className="text-center mb-16">
        <div className="inline-flex items-center gap-3 mb-6">
          <div className="w-10 h-10 rounded-xl bg-slate-800 flex items-center justify-center">
            <svg className="w-5 h-5 text-slate-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 3H5a2 2 0 00-2 2v4m6-6h10a2 2 0 012 2v4M9 3v18m0 0h10a2 2 0 002-2V9M9 21H5a2 2 0 01-2-2V9m0 0h18" />
            </svg>
          </div>
          <h1 className="text-2xl font-bold text-slate-100 tracking-tight">Myne</h1>
        </div>
        <p className="text-slate-400 text-base max-w-sm mx-auto">
          Your AI coding agent, reflected back at you.
        </p>
      </div>

      {/* Agent tiles */}
      <div className="grid grid-cols-2 gap-5 w-full max-w-2xl">
        {/* Claude Code tile */}
        <Link
          href="/claude"
          className="group bg-slate-900 border border-slate-800 hover:border-blue-700/60 hover:bg-slate-800/60 rounded-2xl p-7 transition-all duration-200"
        >
          <div className="flex items-start gap-4 mb-6">
            <div className="w-12 h-12 rounded-xl bg-blue-600/20 border border-blue-700/40 flex items-center justify-center flex-shrink-0 group-hover:bg-blue-600/30 transition-colors">
              <svg className="w-6 h-6 text-blue-400" fill="currentColor" viewBox="0 0 24 24">
                <path d="M12 2C6.477 2 2 6.477 2 12s4.477 10 10 10 10-4.477 10-10S17.523 2 12 2zm0 18c-4.411 0-8-3.589-8-8s3.589-8 8-8 8 3.589 8 8-3.589 8-8 8zm1-13h-2v6l5.25 3.15.75-1.23-4-2.37V7z"/>
              </svg>
            </div>
            <div>
              <h2 className="text-lg font-semibold text-slate-100 group-hover:text-white transition-colors">
                Claude Code
              </h2>
              <p className="text-sm text-slate-500 mt-0.5">Anthropic</p>
            </div>
          </div>

          <p className="text-sm text-slate-500 leading-relaxed mb-6">
            Session history, token usage, tool calls, MCP servers, and project breakdowns from <span className="font-mono text-slate-600">~/.claude</span>
          </p>

          <div className="flex items-center gap-2 text-sm text-blue-400 font-medium group-hover:gap-3 transition-all">
            <span>Open monitor</span>
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
            </svg>
          </div>
        </Link>

        {/* Codex tile */}
        <Link
          href="/codex"
          className="group bg-slate-900 border border-slate-800 hover:border-green-700/60 hover:bg-slate-800/60 rounded-2xl p-7 transition-all duration-200"
        >
          <div className="flex items-start gap-4 mb-6">
            <div className="w-12 h-12 rounded-xl bg-green-600/20 border border-green-700/40 flex items-center justify-center flex-shrink-0 group-hover:bg-green-600/30 transition-colors">
              <svg className="w-6 h-6 text-green-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 20l4-16m4 4l4 4-4 4M6 16l-4-4 4-4" />
              </svg>
            </div>
            <div>
              <h2 className="text-lg font-semibold text-slate-100 group-hover:text-white transition-colors">
                Codex
              </h2>
              <p className="text-sm text-slate-500 mt-0.5">OpenAI</p>
            </div>
          </div>

          <p className="text-sm text-slate-500 leading-relaxed mb-6">
            Thread history, token usage, project activity, and model breakdowns from <span className="font-mono text-slate-600">~/.codex</span>
          </p>

          <div className="flex items-center gap-2 text-sm text-green-400 font-medium group-hover:gap-3 transition-all">
            <span>Open monitor</span>
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
            </svg>
          </div>
        </Link>
      </div>

      <p className="mt-12 text-xs text-slate-700">Myne</p>
    </div>
  )
}
