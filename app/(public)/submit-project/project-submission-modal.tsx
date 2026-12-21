'use client'

import { useEffect, useRef } from 'react'
import { useRouter } from 'next/navigation'
import { X } from 'lucide-react'
import { ProjectSubmissionForm } from './project-submission-form'

export function ProjectSubmissionModal() {
  const router = useRouter()
  const dialogRef = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return

    const previousOverflow = document.documentElement.style.overflow
    document.documentElement.style.overflow = 'hidden'
    dialog.showModal()

    return () => {
      dialog.close()
      document.documentElement.style.overflow = previousOverflow
    }
  }, [])

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="project-submission-title"
      aria-describedby="project-submission-description"
      onCancel={(event) => {
        event.preventDefault()
        router.back()
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) router.back()
      }}
      className="m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-3xl overflow-y-auto rounded-2xl bg-[#FFFBEB] p-0 shadow-2xl backdrop:bg-black/60 backdrop:backdrop-blur-sm"
    >
      <div className="relative border-b border-amber-100 bg-white px-6 py-6 pr-16 sm:px-10 sm:py-8 sm:pr-20">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#EA580C]">Bring Your Project</p>
        <h2 id="project-submission-title" className="mt-2 text-2xl font-bold text-gray-900 sm:text-3xl">
          Submit Your Project
        </h2>
        <p id="project-submission-description" className="mt-2 text-sm leading-relaxed text-gray-600">
          Tell us about your project and share any documents you have. All documents are optional.
        </p>
        <button
          type="button"
          onClick={() => router.back()}
          aria-label="Close project submission"
          className="absolute right-4 top-4 flex h-11 w-11 items-center justify-center rounded-full text-gray-600 transition-colors hover:bg-gray-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F59E0B] sm:right-6 sm:top-6"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>
      <div className="p-4 sm:p-6">
        <ProjectSubmissionForm />
      </div>
    </dialog>
  )
}
