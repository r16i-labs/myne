import { NextResponse } from 'next/server'
import { getClaudeBashPatterns } from '@/lib/parse-claude'

export const dynamic = 'force-dynamic'

export async function GET() {
  try {
    const data = getClaudeBashPatterns()
    return NextResponse.json(data)
  } catch (err) {
    return NextResponse.json(
      { error: 'Failed to load command patterns', detail: String(err) },
      { status: 500 }
    )
  }
}
