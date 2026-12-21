import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createClient } from '@supabase/supabase-js'
import { getSellerProjectDocument, getSellerProjectDocuments, getSellerProjects } from '../lib/seller-project-access'

const sellerA = '00000000-0000-0000-0000-000000000001'
const sellerB = '00000000-0000-0000-0000-000000000002'
const inquiryId = '00000000-0000-0000-0000-000000000003'
const documentId = '00000000-0000-0000-0000-000000000004'

function mockAdmin() {
  const requests: URL[] = []
  const admin = createClient('https://supabase.test', 'test-key', {
    global: {
      fetch: async (input) => {
        const url = new URL(String(input))
        requests.push(url)
        const isAssignmentQuery = url.pathname.endsWith('/project_inquiry_assignments')
        const sellerFilter = isAssignmentQuery ? 'seller_id' : 'inquiries.project_inquiry_assignments.seller_id'
        const subjectFilter = isAssignmentQuery ? 'inquiry.subject' : 'inquiries.subject'
        const allowed = url.searchParams.get(sellerFilter) === `eq.${sellerA}` &&
          url.searchParams.get(subjectFilter) === 'eq.Project Submission'
        const isSingleDocument = url.searchParams.has('id')
        if (isSingleDocument) {
          return Response.json(allowed ? { storage_path: 'private/path', file_name: 'plan.pdf' } : null)
        }
        if (isAssignmentQuery) {
          return Response.json(allowed ? [{ inquiry: { id: inquiryId, name: 'Customer' } }] : [])
        }
        return Response.json(allowed ? [{ id: documentId, inquiry_id: inquiryId, file_name: 'plan.pdf' }] : [])
      },
    },
  })
  return { admin, requests }
}

test('project list is restricted to the assigned seller and project submissions', async () => {
  const { admin, requests } = mockAdmin()
  const own = await getSellerProjects(admin, sellerA, 0, 50)
  const other = await getSellerProjects(admin, sellerB, 0, 50)
  assert.equal(own.data?.length, 1)
  assert.deepEqual(other.data, [])
  assert.match(requests[0].searchParams.get('select') ?? '', /inquiries!inner/)
  assert.equal(requests[1].searchParams.get('seller_id'), `eq.${sellerB}`)
})

test('document listings and downloads require the current assignment', async () => {
  const { admin, requests } = mockAdmin()
  const ownList = await getSellerProjectDocuments(admin, sellerA, [inquiryId])
  const otherList = await getSellerProjectDocuments(admin, sellerB, [inquiryId])
  const ownDocument = await getSellerProjectDocument(admin, sellerA, inquiryId, documentId)
  const otherDocument = await getSellerProjectDocument(admin, sellerB, inquiryId, documentId)
  assert.equal(ownList.data?.length, 1)
  assert.deepEqual(otherList.data, [])
  assert.equal(ownDocument.data?.file_name, 'plan.pdf')
  assert.equal(otherDocument.data, null)
  assert.match(requests[3].searchParams.get('select') ?? '', /project_inquiry_assignments!inner/)
  assert.equal(requests[3].searchParams.get('inquiry_id'), `eq.${inquiryId}`)
  assert.equal(requests[3].searchParams.get('id'), `eq.${documentId}`)
})
