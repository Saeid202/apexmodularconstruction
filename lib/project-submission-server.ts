import { createAdminClient } from '@/lib/supabase/admin'

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

export function isSubmissionId(value: unknown): value is string {
  return typeof value === 'string' && uuid.test(value)
}

export function getSubmissionId(request: Request): string | null {
  const id = request.headers.get('x-project-submission-id')
  return isSubmissionId(id) ? id : null
}

export async function getPendingSubmission(admin: NonNullable<ReturnType<typeof createAdminClient>>, id: string) {
  return admin.from('project_submission_sessions').select('id')
    .eq('id', id).eq('state', 'pending').maybeSingle()
}
