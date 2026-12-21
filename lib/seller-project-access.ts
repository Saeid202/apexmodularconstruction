import type { SupabaseClient } from '@supabase/supabase-js'
import { PROJECT_INQUIRY_SUBJECT } from '@/lib/project-submissions'

export type SellerProject = { id: string; name: string; email: string; message: string; created_at: string }

export function getSellerProjects(admin: SupabaseClient, sellerId: string, from: number, to: number) {
  return admin.from('project_inquiry_assignments')
    .select('inquiry:inquiries!inner(id, name, email, message, created_at, subject)')
    .eq('seller_id', sellerId)
    .eq('inquiry.subject', PROJECT_INQUIRY_SUBJECT)
    .order('assigned_at', { ascending: false })
    .order('inquiry_id', { ascending: false })
    .range(from, to)
    .overrideTypes<{ inquiry: SellerProject }[], { merge: false }>()
}

export function getSellerProjectDocuments(admin: SupabaseClient, sellerId: string, inquiryIds: string[]) {
  return admin.from('project_inquiry_documents')
    .select('id, inquiry_id, category, file_name, inquiries!inner(subject, project_inquiry_assignments!inner(seller_id))')
    .in('inquiry_id', inquiryIds)
    .eq('inquiries.subject', PROJECT_INQUIRY_SUBJECT)
    .eq('inquiries.project_inquiry_assignments.seller_id', sellerId)
}

export function getSellerProjectDocument(admin: SupabaseClient, sellerId: string, inquiryId: string, documentId: string) {
  return admin.from('project_inquiry_documents')
    .select('storage_path, file_name, inquiries!inner(subject, project_inquiry_assignments!inner(seller_id))')
    .eq('id', documentId)
    .eq('inquiry_id', inquiryId)
    .eq('inquiries.subject', PROJECT_INQUIRY_SUBJECT)
    .eq('inquiries.project_inquiry_assignments.seller_id', sellerId)
    .maybeSingle()
}
