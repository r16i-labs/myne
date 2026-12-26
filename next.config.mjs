/** @type {import("next").NextConfig} */
const config = {
  turbopack: {},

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
