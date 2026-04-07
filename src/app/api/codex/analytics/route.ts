import { NextResponse } from 'next/server'
import { getCodexAnalyticsData } from '@/lib/parse-codex'

export const dynamic = 'force-dynamic'

export async function GET() {
  try {
    const data = getCodexAnalyticsData()
    return NextResponse.json(data)
  } catch (err) {
    return NextResponse.json(
      { error: 'Failed to load Codex analytics', detail: String(err) },
      { status: 500 }
    )
  }
}
