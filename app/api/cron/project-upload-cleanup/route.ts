import { PROJECT_DOCUMENT_BUCKET } from '@/lib/project-submissions'
import { createAdminClient } from '@/lib/supabase/admin'

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET
  if (!secret) {
    console.error('Project upload cleanup: CRON_SECRET is not configured')
    return new Response('Cleanup is not configured', { status: 503 })
  }
  if (request.headers.get('authorization') !== `Bearer ${secret}`) {
    return new Response('Unauthorized', { status: 401 })
  }
  const admin = createAdminClient()
  if (!admin) {
    console.error('Project upload cleanup: admin client is not configured')
    return new Response('Cleanup is unavailable', { status: 503 })
  }
  const cutoff = new Date(Date.now() - 48 * 60 * 60 * 1000).toISOString()
  const expired = await admin.from('project_submission_sessions')
    .update({ state: 'cancelled' }).eq('state', 'pending').lt('updated_at', cutoff)
  if (expired.error) {
    console.error('Unable to expire project uploads:', expired.error)
    return new Response('Unable to expire uploads', { status: 500 })
  }

  for (let batch = 0; batch < 20; batch++) {
    const sessions = await admin.from('project_submission_sessions')
      .select('id').eq('state', 'cancelled').lt('updated_at', cutoff)
      .order('updated_at').limit(1)
    if (sessions.error) {
      console.error('Unable to find expired project uploads:', sessions.error)
      return new Response('Unable to find expired uploads', { status: 500 })
    }
    if (!sessions.data?.length) break
    const sessionId = sessions.data[0].id
    const documents = await admin.from('project_submission_staged_documents')
      .select('id, storage_path').eq('session_id', sessionId).limit(100)
    if (documents.error) {
      console.error('Unable to find expired project documents:', documents.error)
      return new Response('Unable to find expired documents', { status: 500 })
    }
    if (documents.data?.length) {
      const { error: storageError } = await admin.storage.from(PROJECT_DOCUMENT_BUCKET)
        .remove(documents.data.map((document: { storage_path: string }) => document.storage_path))
      if (storageError) {
        console.error('Unable to remove expired project documents:', storageError)
        return new Response('Unable to remove expired documents', { status: 500 })
      }
      const deleted = await admin.from('project_submission_staged_documents')
        .delete().eq('session_id', sessionId)
        .in('id', documents.data.map((document: { id: string }) => document.id))
      if (deleted.error) {
        console.error('Unable to remove expired project document records:', deleted.error)
        return new Response('Unable to remove expired document records', { status: 500 })
      }
    } else {
      const deleted = await admin.from('project_submission_sessions').delete()
        .eq('id', sessionId).eq('state', 'cancelled').lt('updated_at', cutoff)
      if (deleted.error) {
        console.error('Unable to remove expired project submission:', deleted.error)
        return new Response('Unable to remove expired submission', { status: 500 })
      }
    }
  }
  const completed = await admin.from('project_submission_sessions').delete()
    .eq('state', 'completed').lt('updated_at', cutoff)
  if (completed.error) {
    console.error('Unable to remove completed upload sessions:', completed.error)
    return new Response('Unable to remove completed sessions', { status: 500 })
  }
  return Response.json({ success: true })
}
