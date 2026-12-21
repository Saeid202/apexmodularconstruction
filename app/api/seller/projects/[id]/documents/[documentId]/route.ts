import { getActiveSellerId } from '@/lib/require-active-seller'
import { PROJECT_DOCUMENT_BUCKET } from '@/lib/project-submissions'
import { getSellerProjectDocument } from '@/lib/seller-project-access'
import { createAdminClient } from '@/lib/supabase/admin'

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string; documentId: string }> }
) {
  const sellerId = await getActiveSellerId()
  if (!sellerId) return new Response('Unauthorized', { status: 401 })

  const admin = createAdminClient()
  if (!admin) return new Response('Document service unavailable', { status: 503 })
  const { id, documentId } = await params
  const { data: document, error } = await getSellerProjectDocument(admin, sellerId, id, documentId)
  if (error) {
    console.error('Unable to load seller project document:', error)
    return new Response('Unable to load document', { status: 500 })
  }
  if (!document) return new Response('Document not found', { status: 404 })

  const filename = document.file_name.replace(/[\r\n"\\]/g, '_')
  const { data, error: signedUrlError } = await admin.storage.from(PROJECT_DOCUMENT_BUCKET)
    .createSignedUrl(document.storage_path, 60, { download: filename })
  if (signedUrlError || !data?.signedUrl) {
    console.error('Unable to create seller document download link:', signedUrlError)
    return new Response('Unable to download document', { status: 500 })
  }
  return new Response(null, {
    status: 303,
    headers: { Location: data.signedUrl, 'Cache-Control': 'private, no-store' },
  })
}
