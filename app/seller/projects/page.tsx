import Link from 'next/link'
import { FolderKanban, FileText } from 'lucide-react'
import { getActiveSellerId } from '@/lib/require-active-seller'
import { isProjectDocumentType, PROJECT_DOCUMENT_TYPES } from '@/lib/project-submissions'
import { getSellerProjectDocuments, getSellerProjects } from '@/lib/seller-project-access'
import { createAdminClient } from '@/lib/supabase/admin'

export const dynamic = 'force-dynamic'

type Document = { id: string; inquiry_id: string; category: string; file_name: string }

export default async function SellerProjectsPage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const sellerId = await getActiveSellerId()
  if (!sellerId) {
    return <p className="p-8 text-sm text-red-700">Projects are available to signed-in active sellers only.</p>
  }

  const admin = createAdminClient()
  if (!admin) {
    console.error('Seller projects: admin client is not configured')
    return <p className="p-8 text-sm text-red-700">Projects are unavailable. Please try again later.</p>
  }

  const requestedPage = Number((await searchParams).page)
  const page = Number.isSafeInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1
  const pageSize = 50
  const { data, error } = await getSellerProjects(admin, sellerId, (page - 1) * pageSize, page * pageSize)
  if (error) {
    console.error('Unable to load seller projects:', error)
    return <p className="p-8 text-sm text-red-700">Unable to load your projects. Please try again.</p>
  }

  const rows = data ?? []
  const projects = rows.slice(0, pageSize).map((row) => row.inquiry)
  let documents: Document[] = []
  let documentsError = false
  if (projects.length) {
    const result = await getSellerProjectDocuments(admin, sellerId, projects.map((project) => project.id))
    if (result.error) {
      console.error('Unable to load seller project documents:', result.error)
      documentsError = true
    } else {
      documents = result.data ?? []
    }
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6 p-4 sm:p-8">
      <div className="flex items-start gap-4">
        <div className="rounded-xl bg-amber-100 p-3 text-gray-800"><FolderKanban className="h-6 w-6" aria-hidden="true" /></div>
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Your Projects</h1>
          <p className="mt-1 text-sm text-gray-600">Project submissions assigned to your business by the Apex team.</p>
        </div>
      </div>
      {documentsError && <p role="alert" className="text-sm text-red-700">Unable to load project documents. Please try again.</p>}
      {projects.length === 0 ? (
        <div className="rounded-2xl border border-gray-200 bg-white p-8 text-center">
          <h2 className="font-semibold text-gray-900">No projects assigned yet</h2>
          <p className="mt-2 text-sm text-gray-500">Projects assigned to you will appear here.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {projects.map((project) => (
            <article key={project.id} className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <h2 className="text-lg font-semibold text-gray-900">{project.name}</h2>
                <time dateTime={project.created_at} className="text-xs text-gray-500">{new Date(project.created_at).toLocaleDateString()}</time>
              </div>
              <a href={`mailto:${project.email}`} className="mt-1 inline-block break-all text-sm text-blue-700 underline">{project.email}</a>
              <p className="mt-4 whitespace-pre-wrap break-words text-sm text-gray-700">{project.message}</p>
              {documents.filter((document) => document.inquiry_id === project.id).map((document) => (
                <div key={document.id} className="mt-3 flex items-start gap-2 text-sm">
                  <FileText className="mt-0.5 h-4 w-4 shrink-0 text-gray-500" aria-hidden="true" />
                  <span>
                    <span className="font-medium text-gray-700">{isProjectDocumentType(document.category) ? PROJECT_DOCUMENT_TYPES[document.category] : 'Document'}: </span>
                    <a className="break-all text-blue-700 underline" href={`/api/seller/projects/${project.id}/documents/${document.id}`}>{document.file_name}</a>
                  </span>
                </div>
              ))}
            </article>
          ))}
        </div>
      )}
      <nav aria-label="Project pages" className="flex items-center gap-4 text-sm">
        {page > 1 && <Link className="text-blue-700 underline" href={`/seller/projects?page=${page - 1}`}>Previous</Link>}
        <span className="text-gray-600">Page {page}</span>
        {rows.length > pageSize && <Link className="text-blue-700 underline" href={`/seller/projects?page=${page + 1}`}>Next</Link>}
      </nav>
    </div>
  )
}
