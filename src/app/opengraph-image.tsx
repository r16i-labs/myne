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
 */
export default function OGImage() {
  return new ImageResponse(
    (
      <div
        style={{
          background: '#0b0f1a',
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          fontFamily: 'system-ui, -apple-system, BlinkMacSystemFont, sans-serif',
        }}
      >
        {/* Logo mark — styled box approximating the hexagon mark */}
        <div
          style={{
            width: 84,
            height: 84,
            background: '#1e293b',
            border: '2px solid #475569',
            borderRadius: 20,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            marginBottom: 32,
          }}
        >
          <div
            style={{
              color: '#cbd5e1',
              fontSize: 52,
              fontWeight: 800,
              lineHeight: 1,
              letterSpacing: '-2px',
              marginTop: -4,
            }}
          >
            M
          </div>
        </div>

        {/* Wordmark */}
        <div
          style={{
            color: '#f1f5f9',
            fontSize: 100,
            fontWeight: 700,
            letterSpacing: '-5px',
            lineHeight: 1,
            marginBottom: 24,
          }}
        >
          myne
        </div>

        {/* Tagline */}
        <div
          style={{
            color: '#64748b',
            fontSize: 32,
            textAlign: 'center',
            letterSpacing: '-0.3px',
            marginBottom: 40,
          }}
        >
          Know how you actually use AI.
        </div>

        {/* Agent + feature pills */}
        <div
          style={{
            display: 'flex',
            gap: 12,
            marginBottom: 52,
          }}
        >
          <div
            style={{
              background: 'rgba(37,99,235,0.15)',
              border: '1px solid rgba(37,99,235,0.35)',
              borderRadius: 100,
              padding: '9px 22px',
              color: '#93c5fd',
              fontSize: 19,
            }}
          >
            Claude Code
          </div>
          <div
            style={{
              background: 'rgba(22,163,74,0.15)',
              border: '1px solid rgba(22,163,74,0.35)',
              borderRadius: 100,
              padding: '9px 22px',
              color: '#86efac',
              fontSize: 19,
            }}
          >
            Codex CLI
          </div>
          <div
            style={{
              background: '#1e293b',
              border: '1px solid #334155',
              borderRadius: 100,
              padding: '9px 22px',
              color: '#64748b',
              fontSize: 19,
            }}
          >
            100% local · free
          </div>
        </div>

        {/* URL */}
        <div
          style={{
            color: '#334155',
            fontSize: 20,
            letterSpacing: '0.5px',
          }}
        >
          myne.r16ilabs.com
        </div>
      </div>
    ),
    { ...size },
  )
}
