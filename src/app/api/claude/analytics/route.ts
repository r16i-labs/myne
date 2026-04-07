import { NextResponse } from 'next/server'
import { getAnalyticsData } from '@/lib/parse-claude'

export const dynamic = 'force-dynamic'

export async function GET() {
  try {
    const data = getAnalyticsData()
    return NextResponse.json(data)
  } catch (err) {
    return NextResponse.json(
      { error: 'Failed to load analytics', detail: String(err) },
      { status: 500 }
    )
  }
}
