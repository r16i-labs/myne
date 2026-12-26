import Link from 'next/link'

export default function NotFound() {
  return (
    <div className="min-h-screen bg-canvas flex flex-col items-center justify-center p-8 text-center">
      <p className="microlabel mb-4">404</p>
      <h1 className="font-display text-3xl text-ink mb-3">Page not found</h1>
      <p className="text-sm text-ink-dim mb-8 max-w-xs leading-relaxed">
        This page doesn&apos;t exist. Head back home to get started.
      </p>
      <Link
        href="/"
        className="inline-flex items-center gap-2 border border-line-strong bg-overlay hover:border-ink-faint px-4 py-2 rounded-sm text-sm text-ink transition-colors"
      >
        <svg className="w-4 h-4 text-ink-faint" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
        </svg>
        Back to home
      </Link>
    </div>
  )
}
