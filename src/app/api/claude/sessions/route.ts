import { NextRequest, NextResponse } from 'next/server'
import { getAllSessions } from '@/lib/parse-claude'

export const dynamic = 'force-dynamic'

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = req.nextUrl
    const search = searchParams.get('search')?.toLowerCase() || ''
    const project = searchParams.get('project') || ''
    const limit = parseInt(searchParams.get('limit') || '50', 10)
    const offset = parseInt(searchParams.get('offset') || '0', 10)
    const includeSubagents = searchParams.get('subagents') === 'true'

    let sessions = getAllSessions(includeSubagents)

    if (project) {
      sessions = sessions.filter(s => s.projectSlug === project)
    }

    if (search) {
      sessions = sessions.filter(
        s =>
          s.firstUserMessage.toLowerCase().includes(search) ||
          s.projectPath.toLowerCase().includes(search) ||
          s.id.toLowerCase().includes(search) ||
          s.gitBranch.toLowerCase().includes(search)
      )
    }

    const total = sessions.length
    const paginated = sessions.slice(offset, offset + limit)

    return NextResponse.json({ sessions: paginated, total, offset, limit })
  } catch (err) {
    return NextResponse.json(
      { error: 'Failed to load sessions', detail: String(err) },
      { status: 500 }
    )
  }
}
