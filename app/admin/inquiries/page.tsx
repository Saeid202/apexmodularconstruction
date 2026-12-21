import { redirect } from 'next/navigation'
import Link from 'next/link'
import { isCurrentUserAdmin } from '@/lib/require-admin'
import { createAdminClient } from '@/lib/supabase/admin'
import { isProjectDocumentType, PROJECT_DOCUMENT_TYPES, PROJECT_INQUIRY_SUBJECT } from '@/lib/project-submissions'
import { ProjectAssignment } from './project-assignment'

export const dynamic = 'force-dynamic'

type Inquiry = {
  id: string
  name: string
  email: string
  subject: string
  message: string
  status: string
  created_at: string
}

type Document = {
  id: string
  inquiry_id: string
  category: string
  file_name: string
}

export default async function AdminInquiriesPage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  if (!await isCurrentUserAdmin()) redirect('/admin/login')
  const requestedPage = Number((await searchParams).page)
  const page = Number.isSafeInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1
  const pageSize = 50
  const admin = createAdminClient()
  if (!admin) {
    console.error('Inquiries: admin client is not configured')
    return <p className="p-8 text-red-700">Inquiries are unavailable. Check the server configuration.</p>
  }

  const { data, error } = await admin.from('inquiries')
    .select('id, name, email, subject, message, status, created_at')
    .order('created_at', { ascending: false })
    .order('id', { ascending: false })
    .range((page - 1) * pageSize, page * pageSize)

  if (error) {
    console.error('Unable to load inquiries:', error)
    return <p className="p-8 text-red-700">Unable to load inquiries. Please try again.</p>
  }

  const inquiries: Inquiry[] = (data ?? []).slice(0, pageSize)
  const hasNextPage = (data ?? []).length > pageSize
  let documents: Document[] = []
  let documentsError = false
  let assignmentError = false
  let assignments: { inquiry_id: string; seller_id: string }[] = []
  let sellers: { id: string; business_name: string; status: string }[] = []
  if (inquiries.length > 0) {
    const result = await admin.from('project_inquiry_documents')
      .select('id, inquiry_id, category, file_name')
      .in('inquiry_id', inquiries.map((inquiry) => inquiry.id))
    if (result.error) {
      console.error('Unable to load inquiry documents:', result.error)
      documentsError = true
    } else {
      documents = result.data ?? []
    }
  }

  const projectIds = inquiries.filter((inquiry) => inquiry.subject === PROJECT_INQUIRY_SUBJECT).map((inquiry) => inquiry.id)
  if (projectIds.length > 0) {
    const [assignmentResult, sellerResult] = await Promise.all([
      admin.from('project_inquiry_assignments').select('inquiry_id, seller_id').in('inquiry_id', projectIds),
      admin.from('sellers').select('id, business_name, status').order('business_name'),
    ])
    if (assignmentResult.error || sellerResult.error) {
      console.error('Unable to load project assignments:', assignmentResult.error, sellerResult.error)
      assignmentError = true
    } else {
      assignments = assignmentResult.data ?? []
      sellers = sellerResult.data ?? []
    }
  }

  return (
    <div className="space-y-6 p-8">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Inquiries</h1>
        <p className="mt-1 text-sm text-gray-500">Customer inquiries and project submissions, newest first.</p>
      </div>
      {documentsError && <p role="alert" className="text-sm text-red-700">Unable to load project documents. Check the database setup and try again.</p>}
      {assignmentError && <p role="alert" className="text-sm text-red-700">Unable to load seller assignments. Check the database setup and try again.</p>}
      {inquiries.length === 0 ? (
        <p className="rounded-xl border bg-white p-8 text-sm text-gray-500">No inquiries yet.</p>
      ) : (
        <div className="space-y-4">
          {inquiries.map((inquiry) => (
            <article key={inquiry.id} className="rounded-xl border border-gray-200 bg-white p-6">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <h2 className="font-semibold text-gray-900">{inquiry.subject}</h2>
                <span className="text-xs text-gray-500">{new Date(inquiry.created_at).toLocaleDateString()} · {inquiry.status.replace('_', ' ')}</span>
              </div>
              <p className="mt-2 text-sm text-gray-700">
                {inquiry.name} · <a className="text-blue-700 underline" href={`mailto:${inquiry.email}`}>{inquiry.email}</a>
              </p>
              <p className="mt-4 whitespace-pre-wrap break-words text-sm text-gray-700">{inquiry.message}</p>
              {documents.filter((document) => document.inquiry_id === inquiry.id).map((document) => (
                <div key={document.id} className="mt-3 text-sm">
                  <span className="font-medium text-gray-700">{isProjectDocumentType(document.category) ? PROJECT_DOCUMENT_TYPES[document.category] : 'Document'}: </span>
                  <a className="break-all text-blue-700 underline" href={`/api/admin/inquiries/${inquiry.id}/documents/${document.id}`}>
                    {document.file_name}
                  </a>
                </div>
              ))}
              {inquiry.subject === PROJECT_INQUIRY_SUBJECT && !assignmentError && (
                <ProjectAssignment
                  inquiryId={inquiry.id}
                  sellerId={assignments.find((assignment) => assignment.inquiry_id === inquiry.id)?.seller_id ?? ''}
                  sellers={sellers}
                />
              )}
            </article>
          ))}
        </div>
      )}
      <nav aria-label="Inquiry pages" className="flex items-center gap-4 text-sm">
        {page > 1 && <Link className="text-blue-700 underline" href={`/admin/inquiries?page=${page - 1}`}>Previous</Link>}
        <span className="text-gray-600">Page {page}</span>
        {hasNextPage && <Link className="text-blue-700 underline" href={`/admin/inquiries?page=${page + 1}`}>Next</Link>}
      </nav>
    </div>
  )
}
