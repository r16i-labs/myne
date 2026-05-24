import Link from 'next/link'

export default function NotFound() {
  return (
    <div className="min-h-screen bg-[#0b0f1a] flex flex-col items-center justify-center p-8 text-center">
      <div className="w-12 h-12 rounded-2xl bg-slate-800 border border-slate-700 flex items-center justify-center mb-6">
        <svg className="w-6 h-6 text-slate-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5}
            d="M9.172 16.172a4 4 0 015.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
      </div>
      <p className="text-xs font-semibold text-slate-600 uppercase tracking-widest mb-3">404</p>
      <h1 className="text-2xl font-bold text-slate-100 tracking-tight mb-3">Page not found</h1>
      <p className="text-sm text-slate-500 mb-8 max-w-xs leading-relaxed">
        This page doesn&apos;t exist. Head back home to get started.
      </p>
      <Link
        href="/"
        className="inline-flex items-center gap-2 bg-slate-800 hover:bg-slate-700 text-slate-200 text-sm font-medium px-4 py-2.5 rounded-lg transition-colors"
      >
        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
        </svg>
        Back to home
      </Link>
    </div>
  )
}
