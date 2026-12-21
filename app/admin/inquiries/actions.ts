'use server'

import { revalidatePath } from 'next/cache'
import { isCurrentUserAdmin } from '@/lib/require-admin'
import { PROJECT_INQUIRY_SUBJECT } from '@/lib/project-submissions'
import { createAdminClient } from '@/lib/supabase/admin'

export type AssignmentState = { message: string; error: boolean }

export async function assignProject(
  _previousState: AssignmentState,
  formData: FormData
): Promise<AssignmentState> {
  if (!await isCurrentUserAdmin()) return { message: 'Not authorized.', error: true }

  const inquiryId = formData.get('inquiryId')
  const sellerId = formData.get('sellerId')
  const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
  if (typeof inquiryId !== 'string' || !uuid.test(inquiryId) ||
      typeof sellerId !== 'string' || (sellerId !== '' && !uuid.test(sellerId))) {
    return { message: 'Invalid project or seller.', error: true }
  }

  const admin = createAdminClient()
  if (!admin) {
    console.error('Project assignment: admin client is not configured')
    return { message: 'Assignment service is unavailable.', error: true }
  }

  const { data: inquiry, error: inquiryError } = await admin.from('inquiries')
    .select('id').eq('id', inquiryId).eq('subject', PROJECT_INQUIRY_SUBJECT).maybeSingle()
  if (inquiryError) {
    console.error('Unable to verify project inquiry:', inquiryError)
    return { message: 'Unable to verify this project.', error: true }
  }
  if (!inquiry) return { message: 'Project not found.', error: true }

  if (sellerId) {
    const { data: seller, error: sellerError } = await admin.from('sellers')
      .select('id').eq('id', sellerId).eq('status', 'active').maybeSingle()
    if (sellerError) {
      console.error('Unable to verify seller for project assignment:', sellerError)
      return { message: 'Unable to verify this seller.', error: true }
    }
    if (!seller) return { message: 'Select an active seller.', error: true }
  }

  const result = sellerId
    ? await admin.from('project_inquiry_assignments').upsert({
      inquiry_id: inquiryId, seller_id: sellerId, assigned_at: new Date().toISOString(),
    }, { onConflict: 'inquiry_id' })
    : await admin.from('project_inquiry_assignments').delete().eq('inquiry_id', inquiryId)

  if (result.error) {
    console.error('Unable to update project assignment:', result.error)
    return { message: 'Unable to save the assignment. Please try again.', error: true }
  }
  revalidatePath('/admin/inquiries')
  revalidatePath('/seller/projects')
  return { message: sellerId ? 'Seller assigned.' : 'Assignment removed.', error: false }
}
