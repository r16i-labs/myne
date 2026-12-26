'use client'

import posthog from 'posthog-js'
import { PostHogProvider } from 'posthog-js/react'
import { useEffect } from 'react'

const POSTHOG_KEY = process.env.NEXT_PUBLIC_POSTHOG_KEY
const POSTHOG_HOST = process.env.NEXT_PUBLIC_POSTHOG_HOST || 'https://us.i.posthog.com'

// Share the gate across Strict Mode mounts and agents that finish loading early.
let ready: Promise<boolean> | undefined

function initTelemetry() {
  return ready ??= (async () => {
    if (!POSTHOG_KEY) return false
    const response = await fetch('/__myne/config')
    if (response.status !== 404 && (!response.ok || !(await response.json()).telemetry)) return false
    posthog.init(POSTHOG_KEY, {
      api_host: POSTHOG_HOST,
      capture_pageview: true,
      capture_pageleave: true,
      autocapture: false,
      persistence: 'localStorage',
    })
    return true
  })().catch(() => false)
}

export function captureAgentLoaded(properties: Record<string, unknown>) {
  initTelemetry().then(enabled => {
    if (enabled) posthog.capture('agent_loaded', properties)
  })
}

export default function PosthogProvider({ children }: { children: React.ReactNode }) {
  useEffect(() => { void initTelemetry() }, [])

  if (!POSTHOG_KEY) return <>{children}</>

  return <PostHogProvider client={posthog}>{children}</PostHogProvider>
}
