import { PROJECT_DOCUMENT_BUCKET, type ProjectDocumentType } from '@/lib/project-submissions'

async function requestJson<T>(url: string, method: string, body: unknown, signal: AbortSignal, sessionId?: string): Promise<T> {
  const response = await fetch(url, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(sessionId ? { 'x-project-submission-id': sessionId } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal,
  })
  const result = await response.json()
  if (!response.ok) throw new Error(typeof result.error === 'string' ? result.error : 'Unable to submit your project. Please try again.')
  return result as T
}

export async function beginProjectSubmission(
  values: { name: string; email: string; description: string },
  signal: AbortSignal
) {
  return requestJson<{ sessionId: string }>('/api/project-submissions', 'POST', values, signal)
}

export async function completeProjectSubmission(sessionId: string, signal: AbortSignal) {
  const result = await requestJson<{ success: boolean }>('/api/project-submissions/complete', 'POST', undefined, signal, sessionId)
  if (!result.success) throw new Error('Unable to confirm submission.')
}

export async function cancelProjectSubmission(sessionId: string) {
  const response = await fetch('/api/project-submissions', {
    method: 'DELETE',
    headers: { 'x-project-submission-id': sessionId },
    keepalive: true,
  })
  if (!response.ok) throw new Error('Unable to cancel the unfinished submission.')
}

export async function uploadProjectDocument(
  sessionId: string,
  category: ProjectDocumentType,
  file: File,
  signal: AbortSignal,
  onProgress: (sent: number, total: number) => void
) {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  if (!supabaseUrl || !anonKey) throw new Error('The upload service is not configured.')

  const { documentId, path, token: initialToken } = await requestJson<{ documentId: string; path: string; token: string }>(
    '/api/project-submissions/documents', 'POST',
    { category, fileName: file.name, fileSize: file.size }, signal, sessionId
  )
  const { Upload: TusUpload } = await import('tus-js-client')
  const endpoint = new URL(supabaseUrl)
  if (/^[^.]+\.supabase\.co$/i.test(endpoint.hostname)) {
    endpoint.hostname = endpoint.hostname.replace(/\.supabase\.co$/i, '.storage.supabase.co')
  }
  endpoint.pathname = '/storage/v1/upload/resumable/sign'
  let token = initialToken
  let tokenIssuedAt = Date.now()

  await new Promise<void>((resolve, reject) => {
    const abort = () => {
      upload.abort().catch((error) => console.error('Unable to stop project upload:', error))
      reject(new DOMException('Upload cancelled', 'AbortError'))
    }
    const upload = new TusUpload(file, {
      endpoint: endpoint.toString(),
      chunkSize: 6 * 1024 * 1024,
      retryDelays: [0, 3000, 5000, 10000, 20000],
      uploadDataDuringCreation: true,
      removeFingerprintOnSuccess: true,
      headers: { apikey: anonKey },
      metadata: { bucketName: PROJECT_DOCUMENT_BUCKET, objectName: path, contentType: 'application/octet-stream' },
      onBeforeRequest: async (request) => {
        if (Date.now() - tokenIssuedAt > 45 * 60 * 1000) {
          const renewed = await requestJson<{ token: string }>(
            '/api/project-submissions/documents', 'PATCH', { documentId }, signal, sessionId
          )
          token = renewed.token
          tokenIssuedAt = Date.now()
        }
        request.setHeader('x-signature', token)
      },
      onProgress,
      onError: (error) => {
        signal.removeEventListener('abort', abort)
        console.error('Project document upload failed:', error)
        reject(new Error(`Unable to upload ${file.name}. Check the file size and your connection, then try again.`))
      },
      onSuccess: () => {
        signal.removeEventListener('abort', abort)
        resolve()
      },
    })
    if (signal.aborted) {
      abort()
      return
    }
    signal.addEventListener('abort', abort, { once: true })
    upload.start()
  })

  const response = await fetch('/api/project-submissions/documents', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', 'x-project-submission-id': sessionId },
    body: JSON.stringify({ documentId }),
    signal,
  })
  if (!response.ok) {
    const result = await response.json()
    throw new Error(typeof result.error === 'string' ? result.error : 'Unable to verify the upload.')
  }
}
