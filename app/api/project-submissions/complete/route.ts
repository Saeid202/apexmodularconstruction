import { getSubmissionId } from '@/lib/project-submission-server'
import { createAdminClient } from '@/lib/supabase/admin'

export async function POST(request: Request) {
  const sessionId = getSubmissionId(request)
  if (!sessionId) return Response.json({ error: 'Invalid submission.' }, { status: 400 })
  const admin = createAdminClient()
  if (!admin) {
    console.error('Project submission completion: admin client is not configured')
    return Response.json({ error: 'Submission service unavailable.' }, { status: 503 })
  }
  const { error } = await admin.rpc('complete_project_submission', { p_session_id: sessionId })
  if (error) {
    console.error('Unable to complete project submission:', error)
    return Response.json({ error: 'Unable to complete your submission. Please try again.' }, { status: 500 })
  }
  return Response.json({ success: true })
}
