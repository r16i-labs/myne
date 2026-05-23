import type { NextConfig } from 'next'

const config: NextConfig = {
  // sql.js loads its WASM via fetch from /sql-wasm.wasm (public dir) — no webpack WASM needed.
  // But we do need to tell webpack that 'fs', 'path', 'crypto' have no browser equivalents.
  webpack: (config, { isServer }) => {
    if (!isServer) {
      config.resolve.fallback = {
        ...config.resolve.fallback,
        fs: false,
        path: false,
        crypto: false,
        os: false,
      }
    }
    return config
  },

  async redirects() {
    return [
      { source: '/sessions', destination: '/claude/sessions', permanent: false },
      { source: '/sessions/:id', destination: '/claude/sessions/:id', permanent: false },
      { source: '/projects', destination: '/claude/projects', permanent: false },
      { source: '/projects/:slug', destination: '/claude/projects/:slug', permanent: false },
      { source: '/analytics', destination: '/claude/analytics', permanent: false },
      { source: '/tools', destination: '/claude/tools', permanent: false },
      { source: '/dashboard', destination: '/claude', permanent: false },
    ]
  },
}

export default config
