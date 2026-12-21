import { randomUUID } from 'node:crypto'
import { getSubmissionId } from '@/lib/project-submission-server'
import { PROJECT_DOCUMENT_BUCKET } from '@/lib/project-submissions'
import { createAdminClient } from '@/lib/supabase/admin'

export async function POST(request: Request) {
  let input: unknown
  try {
    input = await request.json()
  } catch {
    return Response.json({ error: 'Invalid form submission.' }, { status: 400 })
  }
  if (!input || typeof input !== 'object' ||
      !('name' in input) || !('email' in input) || !('description' in input) ||
      typeof input.name !== 'string' || typeof input.email !== 'string' || typeof input.description !== 'string') {
    return Response.json({ error: 'Please complete the form.' }, { status: 400 })
  }
  const name = input.name.trim()
  const email = input.email.trim().toLowerCase()
  const description = input.description.trim()
  if (!name || name.length > 120 || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || description.length > 5000) {
    return Response.json({ error: 'Please provide a valid name, email and description.' }, { status: 400 })
  }
  if (process.env.VERCEL_ENV === 'production' && !process.env.CRON_SECRET) {
    console.error('Project submission cleanup is not configured: CRON_SECRET is missing')
    return Response.json({ error: 'Project submission is not configured. Please contact the site administrator.' }, { status: 503 })
  }
  const admin = createAdminClient()
  if (!admin) {
    console.error('Project submission: admin client is not configured')
    return Response.json({ error: 'Submission is unavailable. Please try again later.' }, { status: 503 })
  }
  const [sessions, bucket] = await Promise.all([
    admin.from('project_submission_sessions').select('id').limit(1),
    admin.storage.getBucket(PROJECT_DOCUMENT_BUCKET),
  ])
  if (sessions.error || bucket.error || bucket.data?.public !== false) {
    console.error('Project submission storage is not ready:', sessions.error, bucket.error)
    return Response.json({ error: 'Submission is unavailable. Please try again later.' }, { status: 503 })
  }
  const id = randomUUID()
  const { error } = await admin.from('project_submission_sessions').insert({ id, name, email, description })
  if (error) {
    console.error('Unable to start project submission:', error)
    return Response.json({ error: 'Unable to start your submission. Please try again.' }, { status: 500 })
  }
  return Response.json({ sessionId: id }, { status: 201, headers: { 'Cache-Control': 'no-store' } })
}

export async function DELETE(request: Request) {
  const id = getSubmissionId(request)
  if (!id) return Response.json({ error: 'Invalid submission.' }, { status: 400 })
  const admin = createAdminClient()
  if (!admin) {
    console.error('Project submission cleanup: admin client is not configured')
    return Response.json({ error: 'Cleanup is unavailable.' }, { status: 503 })
  }
  const { error } = await admin.from('project_submission_sessions')
    .update({ state: 'cancelled', updated_at: new Date().toISOString() })
    .eq('id', id).eq('state', 'pending')
  if (error) {
    console.error('Unable to cancel project submission:', error)
    return Response.json({ error: 'Unable to cancel submission.' }, { status: 500 })
  }
  return new Response(null, { status: 204 })
}
