import { ImageResponse } from 'next/og'

export const runtime = 'edge'
export const alt = 'Myne — AI session analytics'
export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'

/*
 * Satori (used by ImageResponse) does not support SVG elements or SVG data-URLs
 * in <img> tags, so the Myne hexagon mark is approximated with CSS boxes here.
 * The actual logo SVGs are used everywhere else (favicon via src/app/icon.svg,
 * homepage via the inlined logo-horizontal.svg).
 *
 * Colors mirror the token hex values in src/app/globals.css ("charcoal signal" palette) — keep in sync with DESIGN.md.
 */
export default function OGImage() {
  return new ImageResponse(
    (
      <div
        style={{
          background: '#090b0d',
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          padding: '0 100px',
          fontFamily: 'ui-sans-serif, system-ui, sans-serif',
          borderTop: '4px solid #e7b85b',
        }}
      >
        {/* Eyebrow */}
        <div
          style={{
            color: '#848e9a',
            fontSize: 22,
            letterSpacing: '8px',
            textTransform: 'uppercase',
            fontFamily: 'ui-monospace, Menlo, monospace',
            marginBottom: 36,
          }}
        >
          MYNE · AI SESSION ANALYTICS
        </div>

        {/* Headline */}
        <div
          style={{
            color: '#f2f4f6',
            fontSize: 96,
            lineHeight: 1.05,
            letterSpacing: '-5px',
            fontWeight: 600,
            marginBottom: 12,
            display: 'flex',
          }}
        >
          Know how you
        </div>
        <div
          style={{
            fontSize: 96,
            lineHeight: 1.05,
            letterSpacing: '-5px',
            fontWeight: 600,
            marginBottom: 48,
            display: 'flex',
            gap: 24,
          }}
        >
          <span style={{ color: '#e7b85b' }}>actually</span>
          <span style={{ color: '#f2f4f6' }}>work with AI.</span>
        </div>

        {/* Agent + feature chips */}
        <div style={{ display: 'flex', gap: 14, marginBottom: 60 }}>
          <div
            style={{
              border: '1px solid rgba(231,184,91,0.4)',
              background: 'rgba(231,184,91,0.08)',
              borderRadius: 2,
              padding: '10px 22px',
              color: '#e7b85b',
              fontSize: 21,
              fontFamily: 'ui-monospace, Menlo, monospace',
            }}
          >
            Claude Code
          </div>
          <div
            style={{
              border: '1px solid rgba(106,167,255,0.4)',
              background: 'rgba(106,167,255,0.08)',
              borderRadius: 2,
              padding: '10px 22px',
              color: '#6aa7ff',
              fontSize: 21,
              fontFamily: 'ui-monospace, Menlo, monospace',
            }}
          >
            Codex CLI
          </div>
          <div
            style={{
              border: '1px solid #252b33',
              background: '#101418',
              borderRadius: 2,
              padding: '10px 22px',
              color: '#acb5bf',
              fontSize: 21,
              fontFamily: 'ui-monospace, Menlo, monospace',
            }}
          >
            100% local · free
          </div>
        </div>

        {/* URL */}
        <div
          style={{
            color: '#848e9a',
            fontSize: 22,
            letterSpacing: '2px',
            fontFamily: 'ui-monospace, Menlo, monospace',
          }}
        >
          myne.r16ilabs.com
        </div>
      </div>
    ),
    { ...size },
  )
}
