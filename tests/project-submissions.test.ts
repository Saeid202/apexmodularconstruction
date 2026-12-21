import assert from 'node:assert/strict'
import { after, test } from 'node:test'
import { POST as start, DELETE as cancel } from '../app/api/project-submissions/route'
import { POST as prepare, PUT as verify } from '../app/api/project-submissions/documents/route'
import { POST as complete } from '../app/api/project-submissions/complete/route'
import { GET as cleanup } from '../app/api/cron/project-upload-cleanup/route'

process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://supabase.test'
process.env.SUPABASE_SERVICE_ROLE_KEY = 'test-service-role-key'

const originalFetch = globalThis.fetch
const originalVercelEnv = process.env.VERCEL_ENV
const originalCronSecret = process.env.CRON_SECRET
delete process.env.VERCEL_ENV
after(() => {
  globalThis.fetch = originalFetch
  if (originalVercelEnv === undefined) delete process.env.VERCEL_ENV
  else process.env.VERCEL_ENV = originalVercelEnv
  if (originalCronSecret === undefined) delete process.env.CRON_SECRET
  else process.env.CRON_SECRET = originalCronSecret
})

function request(path: string, method: string, body?: unknown, sessionId?: string) {
  return new Request(`http://localhost${path}`, {
    method,
    headers: {
      'content-type': 'application/json',
      ...(sessionId ? { 'x-project-submission-id': sessionId } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
}

function setupStorage({ publicBucket = false, uploadedSize }: { publicBucket?: boolean; uploadedSize?: number } = {}) {
  const documents = new Map<string, { sessionId: string; size: number; verified: boolean }>()
  const calls: string[] = []
  let inquiry: { id: string; name: string; email: string; description: string } | null = null
  let cancelled = false
  let completed = false
  globalThis.fetch = async (input, init) => {
    const url = new URL(String(input))
    const method = init?.method ?? 'GET'
    const body = typeof init?.body === 'string' ? JSON.parse(init.body) : {}
    calls.push(`${method} ${url.pathname}`)
    if (method === 'GET' && url.pathname === '/rest/v1/project_submission_sessions') return Response.json([])
    if (method === 'GET' && url.pathname === '/storage/v1/bucket/project-submissions') {
      return Response.json({ id: 'project-submissions', public: publicBucket })
    }
    if (method === 'POST' && url.pathname === '/rest/v1/project_submission_sessions') {
      inquiry = body
      return new Response(null, { status: 201 })
    }
    if (method === 'PATCH' && url.pathname === '/rest/v1/project_submission_sessions') {
      cancelled = body.state === 'cancelled'
      return new Response(null, { status: 204 })
    }
    if (method === 'POST' && url.pathname === '/rest/v1/rpc/reserve_project_submission_document') {
      documents.set(body.p_document_id, { sessionId: body.p_session_id, size: body.p_file_size, verified: false })
      return Response.json(null)
    }
    if (method === 'POST' && url.pathname.startsWith('/storage/v1/object/upload/sign/')) {
      return Response.json({ url: '/object/upload/sign/test?token=test-token' })
    }
    if (method === 'GET' && url.pathname === '/rest/v1/project_submission_staged_documents') {
      const id = url.searchParams.get('id')?.replace('eq.', '') ?? ''
      const sessionId = url.searchParams.get('session_id')?.replace('eq.', '')
      const doc = documents.get(id)
      return Response.json(doc && doc.sessionId === sessionId
        ? [{ storage_path: `${sessionId}/${id}`, file_size: doc.size }]
        : [])
    }
    if (method === 'GET' && url.pathname.startsWith('/storage/v1/object/info/project-submissions/')) {
      const id = url.pathname.split('/').pop() ?? ''
      const doc = documents.get(id)
      return Response.json({ size: uploadedSize ?? doc?.size })
    }
    if (method === 'POST' && url.pathname === '/rest/v1/rpc/verify_project_submission_document') {
      const doc = documents.get(body.p_document_id)
      if (doc) doc.verified = true
      return Response.json(null)
    }
    if (method === 'POST' && url.pathname === '/rest/v1/rpc/complete_project_submission') {
      if ([...documents.values()].some((doc) => !doc.verified)) {
        return Response.json({ message: 'Submission has incomplete uploads' }, { status: 400 })
      }
      completed = true
      return Response.json(body.p_session_id)
    }
    throw new Error(`Unexpected request: ${method} ${url.pathname}`)
  }
  return { documents, calls, getInquiry: () => inquiry, isCancelled: () => cancelled, isCompleted: () => completed }
}

async function startSession() {
  const response = await start(request('/api/project-submissions', 'POST', {
    name: 'Example', email: 'example@example.invalid', description: 'A project',
  }))
  assert.equal(response.status, 201)
  return (await response.json()).sessionId as string
}

test('accepts more than eight documents and more than 3 MB without sending file data through the server', async () => {
  const state = setupStorage()
  const sessionId = await startSession()
  for (let index = 0; index < 10; index++) {
    const response = await prepare(request('/api/project-submissions/documents', 'POST', {
      category: 'floor_plan', fileName: `plan-${index}.pdf`, fileSize: 5 * 1024 * 1024,
    }, sessionId))
    assert.equal(response.status, 200)
    const { documentId, token } = await response.json()
    assert.equal(token, 'test-token')
    const verified = await verify(request('/api/project-submissions/documents', 'PUT', { documentId }, sessionId))
    assert.equal(verified.status, 204)
  }
  const response = await complete(request('/api/project-submissions/complete', 'POST', undefined, sessionId))
  assert.equal(response.status, 200)
  assert.equal(state.documents.size, 10)
  assert.equal(state.isCompleted(), true)
  assert.equal(state.getInquiry()?.email, 'example@example.invalid')
  assert.equal(state.calls.some((call) => call.startsWith('POST /storage/v1/object/project-submissions/')), false)
})

test('does not start a submission when storage is public', async () => {
  const state = setupStorage({ publicBucket: true })
  const response = await start(request('/api/project-submissions', 'POST', {
    name: 'Example', email: 'example@example.invalid', description: '',
  }))
  assert.equal(response.status, 503)
  assert.equal(state.getInquiry(), null)
})

test('rejects unsupported files and refuses to verify incomplete uploads', async () => {
  const state = setupStorage({ uploadedSize: 1 })
  const sessionId = await startSession()
  const invalid = await prepare(request('/api/project-submissions/documents', 'POST', {
    category: 'other', fileName: 'file.exe', fileSize: 5,
  }, sessionId))
  assert.equal(invalid.status, 400)
  const response = await prepare(request('/api/project-submissions/documents', 'POST', {
    category: 'other', fileName: 'file.pdf', fileSize: 5,
  }, sessionId))
  const { documentId } = await response.json()
  assert.equal((await verify(request('/api/project-submissions/documents', 'PUT', { documentId }, sessionId))).status, 400)
  assert.equal((await complete(request('/api/project-submissions/complete', 'POST', undefined, sessionId))).status, 500)
  assert.equal(state.isCompleted(), false)
  assert.equal((await cancel(request('/api/project-submissions', 'DELETE', undefined, sessionId))).status, 204)
  assert.equal(state.isCancelled(), true)
})

test('scheduled cleanup rejects requests without the configured secret', async () => {
  process.env.CRON_SECRET = 'test-cleanup-secret'
  assert.equal((await cleanup(request('/api/cron/project-upload-cleanup', 'GET'))).status, 401)
})

test('scheduled cleanup removes only expired staged documents and preserves completed submissions', async () => {
  process.env.CRON_SECRET = 'test-cleanup-secret'
  let sessionExists = true
  let documentExists = true
  const removed: string[] = []
  globalThis.fetch = async (input, init) => {
    const url = new URL(String(input))
    const method = init?.method ?? 'GET'
    if (method === 'PATCH' && url.pathname === '/rest/v1/project_submission_sessions') {
      assert.equal(url.searchParams.get('state'), 'eq.pending')
      assert.ok(url.searchParams.get('updated_at')?.startsWith('lt.'))
      return new Response(null, { status: 204 })
    }
    if (method === 'GET' && url.pathname === '/rest/v1/project_submission_sessions') {
      assert.equal(url.searchParams.get('state'), 'eq.cancelled')
      return Response.json(sessionExists ? [{ id: 'expired-session' }] : [])
    }
    if (method === 'GET' && url.pathname === '/rest/v1/project_submission_staged_documents') {
      return Response.json(documentExists ? [{ id: 'document', storage_path: 'expired-session/document' }] : [])
    }
    if (method === 'DELETE' && url.pathname === '/storage/v1/object/project-submissions') {
      const body = JSON.parse(String(init?.body))
      removed.push(...body.prefixes)
      return Response.json([])
    }
    if (method === 'DELETE' && url.pathname === '/rest/v1/project_submission_staged_documents') {
      documentExists = false
      return new Response(null, { status: 204 })
    }
    if (method === 'DELETE' && url.pathname === '/rest/v1/project_submission_sessions') {
      if (url.searchParams.get('state') === 'eq.cancelled') sessionExists = false
      else assert.equal(url.searchParams.get('state'), 'eq.completed')
      return new Response(null, { status: 204 })
    }
    throw new Error(`Unexpected cleanup request: ${method} ${url.pathname}`)
  }
  const response = await cleanup(new Request('http://localhost/api/cron/project-upload-cleanup', {
    headers: { authorization: 'Bearer test-cleanup-secret' },
  }))
  assert.equal(response.status, 200)
  assert.deepEqual(removed, ['expired-session/document'])
  assert.equal(sessionExists, false)
  assert.equal(documentExists, false)
})
