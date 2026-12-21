import { isCurrentUserAdmin } from '@/lib/require-admin'
import { PROJECT_DOCUMENT_BUCKET } from '@/lib/project-submissions'
import { createAdminClient } from '@/lib/supabase/admin'

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string; documentId: string }> }
) {
  if (!await isCurrentUserAdmin()) return new Response('Unauthorized', { status: 401 })
  const { id, documentId } = await params
  const admin = createAdminClient()
  if (!admin) return new Response('Document service unavailable', { status: 503 })
  const { data: document, error } = await admin.from('project_inquiry_documents')
    .select('storage_path, file_name')
    .eq('id', documentId)
    .eq('inquiry_id', id)
    .maybeSingle()
  if (error) {
    console.error('Unable to load project document:', error)
    return new Response('Unable to load document', { status: 500 })
  }
  if (!document) return new Response('Document not found', { status: 404 })
  const filename = document.file_name.replace(/[\r\n"\\]/g, '_')
  const { data, error: signedUrlError } = await admin.storage.from(PROJECT_DOCUMENT_BUCKET)
    .createSignedUrl(document.storage_path, 60, { download: filename })
  if (signedUrlError || !data?.signedUrl) {
    console.error('Unable to create project document download link:', signedUrlError)
    return new Response('Unable to download document', { status: 500 })
  }
  return new Response(null, {
    status: 303,
    headers: { Location: data.signedUrl, 'Cache-Control': 'private, no-store' },
  })
}
