export const PROJECT_DOCUMENT_TYPES = {
  architectural: 'Architectural Drawing / Sketch',
  floor_plan: 'Floor Plan',
  site_plan: 'Site Plan / Land Survey',
  other: 'Other Documents',
} as const

export type ProjectDocumentType = keyof typeof PROJECT_DOCUMENT_TYPES

export const PROJECT_DOCUMENT_BUCKET = 'project-submissions'
export const PROJECT_DOCUMENT_ACCEPT = '.pdf,.jpg,.jpeg,.png,.doc,.docx,.xls,.xlsx,.dwg'
export const PROJECT_INQUIRY_SUBJECT = 'Project Submission'

export function isProjectDocumentType(value: string): value is ProjectDocumentType {
  return Object.prototype.hasOwnProperty.call(PROJECT_DOCUMENT_TYPES, value)
}

export function isAllowedProjectDocumentName(name: string): boolean {
  return name.length <= 180 && /\.(pdf|jpe?g|png|docx?|xlsx?|dwg)$/i.test(name)
}
