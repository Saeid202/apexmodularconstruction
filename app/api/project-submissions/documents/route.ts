import { randomUUID } from 'node:crypto'
import { getPendingSubmission, getSubmissionId, isSubmissionId } from '@/lib/project-submission-server'
import { isAllowedProjectDocumentName, isProjectDocumentType, PROJECT_DOCUMENT_BUCKET } from '@/lib/project-submissions'
import { createAdminClient } from '@/lib/supabase/admin'

async function getInput(request: Request): Promise<unknown> {
  try {
    return await request.json()
  } catch {
    return null
  }
}

export async function POST(request: Request) {
  const sessionId = getSubmissionId(request)
  const input = await getInput(request)
  if (!sessionId || !input || typeof input !== 'object' ||
      !('category' in input) || !('fileName' in input) || !('fileSize' in input) ||
      typeof input.category !== 'string' || !isProjectDocumentType(input.category) ||
      typeof input.fileName !== 'string' || !isAllowedProjectDocumentName(input.fileName) ||
      typeof input.fileSize !== 'number' || !Number.isSafeInteger(input.fileSize) || input.fileSize <= 0) {
    return Response.json({ error: 'Please select a non-empty PDF, image, Word, Excel or DWG file.' }, { status: 400 })
  }
  const admin = createAdminClient()
  if (!admin) {
    console.error('Project document upload: admin client is not configured')
    return Response.json({ error: 'Upload service unavailable.' }, { status: 503 })
  }
  const documentId = randomUUID()
  const { error: reserveError } = await admin.rpc('reserve_project_submission_document', {
    p_session_id: sessionId, p_document_id: documentId, p_category: input.category,
    p_file_name: input.fileName, p_file_size: input.fileSize,
  })
  if (reserveError) {
    console.error('Unable to prepare project document:', reserveError)
    return Response.json({ error: 'Unable to prepare the document. Please try again.' }, { status: 500 })
  }
  const path = `${sessionId}/${documentId}`
  const { data, error } = await admin.storage.from(PROJECT_DOCUMENT_BUCKET).createSignedUploadUrl(path)
  if (error || !data?.token) {
    console.error('Unable to sign project document upload:', error)
    return Response.json({ error: 'Unable to prepare the document. Please try again.' }, { status: 500 })
  }
  return Response.json({ documentId, path, token: data.token }, { headers: { 'Cache-Control': 'no-store' } })
}

export async function PATCH(request: Request) {
  const sessionId = getSubmissionId(request)
  const input = await getInput(request)
  if (!sessionId || !input || typeof input !== 'object' || !('documentId' in input) || !isSubmissionId(input.documentId)) {
    return Response.json({ error: 'Invalid document.' }, { status: 400 })
  }
  const admin = createAdminClient()
  if (!admin) {
    console.error('Project document upload: admin client is not configured')
    return Response.json({ error: 'Upload service unavailable.' }, { status: 503 })
  }
  const [session, document] = await Promise.all([
    getPendingSubmission(admin, sessionId),
    admin.from('project_submission_staged_documents').select('storage_path')
      .eq('session_id', sessionId).eq('id', input.documentId).eq('verified', false).maybeSingle(),
  ])
  if (session.error || document.error) {
    console.error('Unable to verify pending project upload:', session.error, document.error)
    return Response.json({ error: 'Unable to continue the upload.' }, { status: 500 })
  }
  if (!session.data || !document.data) return Response.json({ error: 'Upload is no longer available.' }, { status: 404 })
  const { data, error } = await admin.storage.from(PROJECT_DOCUMENT_BUCKET).createSignedUploadUrl(document.data.storage_path)
  if (error || !data?.token) {
    console.error('Unable to renew project upload token:', error)
    return Response.json({ error: 'Unable to continue the upload.' }, { status: 500 })
  }
  const heartbeat = await admin.from('project_submission_sessions').update({ updated_at: new Date().toISOString() })
    .eq('id', sessionId).eq('state', 'pending').select('id').maybeSingle()
  if (heartbeat.error) {
    console.error('Unable to update project upload activity:', heartbeat.error)
    return Response.json({ error: 'Unable to continue the upload.' }, { status: 500 })
  }
  if (!heartbeat.data) return Response.json({ error: 'Upload is no longer available.' }, { status: 404 })
  return Response.json({ token: data.token }, { headers: { 'Cache-Control': 'no-store' } })
}

export async function PUT(request: Request) {
  const sessionId = getSubmissionId(request)
  const input = await getInput(request)
  if (!sessionId || !input || typeof input !== 'object' || !('documentId' in input) || !isSubmissionId(input.documentId)) {
    return Response.json({ error: 'Invalid document.' }, { status: 400 })
  }
  const admin = createAdminClient()
  if (!admin) {
    console.error('Project document verification: admin client is not configured')
    return Response.json({ error: 'Upload service unavailable.' }, { status: 503 })
  }
  const { data: document, error: documentError } = await admin.from('project_submission_staged_documents')
    .select('storage_path, file_size').eq('id', input.documentId).eq('session_id', sessionId).maybeSingle()
  if (documentError) {
    console.error('Unable to find project document:', documentError)
    return Response.json({ error: 'Unable to verify the upload.' }, { status: 500 })
  }
  if (!document) return Response.json({ error: 'Document not found.' }, { status: 404 })
  const { data: object, error: objectError } = await admin.storage.from(PROJECT_DOCUMENT_BUCKET).info(document.storage_path)
  if (objectError || !object || (object.size ?? object.metadata?.size) !== Number(document.file_size)) {
    console.error('Unable to verify uploaded project document:', objectError)
    return Response.json({ error: 'The document upload could not be verified. Please try again.' }, { status: 400 })
  }
  const { error } = await admin.rpc('verify_project_submission_document', {
    p_session_id: sessionId, p_document_id: input.documentId,
  })
  if (error) {
    console.error('Unable to mark project document as uploaded:', error)
    return Response.json({ error: 'Unable to verify the upload.' }, { status: 500 })
  }
  return new Response(null, { status: 204 })
}
