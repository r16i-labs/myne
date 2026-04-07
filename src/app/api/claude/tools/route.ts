import { NextResponse } from 'next/server'
import { getToolsData } from '@/lib/parse-claude'

export const dynamic = 'force-dynamic'

export async function GET() {
  try {
    const data = getToolsData()
    return NextResponse.json(data)
  } catch (err) {
    return NextResponse.json(
      { error: 'Failed to load tools data', detail: String(err) },
      { status: 500 }
    )
  }
}
