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
 * Colors mirror the token hex values in src/app/globals.css ("instrument
 * ledger" palette) — keep in sync with DESIGN.md.
 */
export default function OGImage() {
  return new ImageResponse(
    (
      <div
        style={{
          background: '#141210',
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          padding: '0 100px',
          fontFamily: 'Georgia, "Times New Roman", serif',
          borderTop: '6px solid #d97757',
        }}
      >
        {/* Eyebrow */}
        <div
          style={{
            color: '#7a7162',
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
            color: '#eae4d8',
            fontSize: 96,
            lineHeight: 1.05,
            letterSpacing: '-1px',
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
            letterSpacing: '-1px',
            marginBottom: 48,
            display: 'flex',
            gap: 24,
          }}
        >
          <span style={{ color: '#d97757', fontStyle: 'italic' }}>actually</span>
          <span style={{ color: '#eae4d8' }}>use AI.</span>
        </div>

        {/* Agent + feature chips */}
        <div style={{ display: 'flex', gap: 14, marginBottom: 60 }}>
          <div
            style={{
              border: '1px solid rgba(217,119,87,0.4)',
              background: 'rgba(217,119,87,0.1)',
              borderRadius: 4,
              padding: '10px 22px',
              color: '#d97757',
              fontSize: 21,
              fontFamily: 'ui-monospace, Menlo, monospace',
            }}
          >
            Claude Code
          </div>
          <div
            style={{
              border: '1px solid rgba(138,171,111,0.4)',
              background: 'rgba(138,171,111,0.1)',
              borderRadius: 4,
              padding: '10px 22px',
              color: '#8aab6f',
              fontSize: 21,
              fontFamily: 'ui-monospace, Menlo, monospace',
            }}
          >
            Codex CLI
          </div>
          <div
            style={{
              border: '1px solid #2d2821',
              background: '#1c1916',
              borderRadius: 4,
              padding: '10px 22px',
              color: '#a89f8f',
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
            color: '#7a7162',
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
