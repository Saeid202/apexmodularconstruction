import type { Metadata } from 'next'
import { PageHeader } from '@/components/ui/PageHeader'
import { ProjectSubmissionForm } from './project-submission-form'

export const metadata: Metadata = {
  title: 'Submit Your Project - Apex Modular Construction',
  description: 'Share your project and documents with the Apex team.',
}

export default function SubmitProjectPage() {
  return (
    <div className="min-h-screen bg-[#FFFBEB]">
      <PageHeader
        eyebrow="Bring Your Project"
        title="Submit Your Project"
        subtitle="Tell us about your project and share any documents you have. All documents are optional."
      />
      <section className="mx-auto max-w-3xl px-5 py-12 sm:px-8">
        <ProjectSubmissionForm />
      </section>
    </div>
  )
}
