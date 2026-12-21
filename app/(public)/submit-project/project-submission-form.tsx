'use client'

import { useEffect, useRef, useState, type FormEvent } from 'react'
import {
  PROJECT_DOCUMENT_ACCEPT,
  PROJECT_DOCUMENT_TYPES,
  type ProjectDocumentType,
} from '@/lib/project-submissions'
import { beginProjectSubmission, cancelProjectSubmission, completeProjectSubmission, uploadProjectDocument } from './project-submission-upload'

const inputClass = 'mt-2 block w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm text-gray-900 focus:border-[#1F2937] focus:outline-none focus:ring-2 focus:ring-[#1F2937]/20'

export function ProjectSubmissionForm() {
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState(false)
  const [progress, setProgress] = useState('')
  const controllerRef = useRef<AbortController | null>(null)
  const sessionRef = useRef<string | null>(null)

  useEffect(() => () => {
    controllerRef.current?.abort()
    if (sessionRef.current) {
      cancelProjectSubmission(sessionRef.current).catch((error) => console.error('Unable to cancel project submission:', error))
    }
  }, [])

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    const formElement = event.currentTarget
    const form = new FormData(formElement)
    const files = (Object.keys(PROJECT_DOCUMENT_TYPES) as ProjectDocumentType[]).flatMap((category) =>
      form.getAll(category).filter((value): value is File => value instanceof File && value.name !== '')
        .map((file) => ({ category, file }))
    )
    if (files.some(({ file }) => file.size === 0)) {
      setError('Please select non-empty documents.')
      return
    }

    const controller = new AbortController()
    controllerRef.current = controller
    let completing = false
    setSubmitting(true)
    try {
      const { sessionId } = await beginProjectSubmission({
        name: String(form.get('name') ?? ''),
        email: String(form.get('email') ?? ''),
        description: String(form.get('description') ?? ''),
      }, controller.signal)
      sessionRef.current = sessionId
      for (let index = 0; index < files.length; index++) {
        const { category, file } = files[index]
        setProgress(`Uploading document ${index + 1} of ${files.length}: ${file.name}`)
        await uploadProjectDocument(sessionId, category, file, controller.signal, (sent, total) => {
          setProgress(`Uploading document ${index + 1} of ${files.length}: ${file.name} (${Math.round(sent / total * 100)}%)`)
        })
      }
      setProgress('Finishing your submission...')
      completing = true
      await completeProjectSubmission(sessionId, controller.signal)
      sessionRef.current = null
      formElement.reset()
      setSuccess(true)
    } catch (err) {
      if (controller.signal.aborted) return
      console.error('Project submission request failed:', err)
      if (sessionRef.current) {
        try {
          await cancelProjectSubmission(sessionRef.current)
        } catch (cleanupError) {
          console.error('Unable to cancel unfinished project submission:', cleanupError)
        }
        sessionRef.current = null
      }
      setError(completing
        ? 'We could not confirm your submission. Please contact our team before submitting again.'
        : err instanceof Error ? err.message : 'Unable to submit your project. Please try again.')
    } finally {
      if (!controller.signal.aborted) {
        setSubmitting(false)
        setProgress('')
      }
      controllerRef.current = null
    }
  }

  if (success) {
    return (
      <div role="status" className="rounded-2xl border border-green-200 bg-white p-8 text-gray-900 shadow-sm">
        <h2 className="text-xl font-semibold">Your project has been submitted</h2>
        <p className="mt-2 text-sm text-gray-600">Thank you. Our team will review your submission and contact you.</p>
        <button type="button" onClick={() => setSuccess(false)} className="mt-5 font-semibold text-[#1F2937] underline">
          Submit another project
        </button>
      </div>
    )
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-7 rounded-2xl border border-gray-200 bg-white p-6 shadow-sm sm:p-10">
      <div className="grid gap-5 sm:grid-cols-2">
        <label className="text-sm font-semibold text-gray-900">
          Name <span className="text-red-700">*</span>
          <input className={inputClass} name="name" autoComplete="name" required maxLength={120} />
        </label>
        <label className="text-sm font-semibold text-gray-900">
          Email <span className="text-red-700">*</span>
          <input className={inputClass} name="email" type="email" autoComplete="email" required maxLength={254} />
        </label>
      </div>
      <fieldset className="space-y-5">
        <legend className="text-lg font-semibold text-gray-900">Project documents</legend>
        <p className="text-sm text-gray-600">
          Optional. Accepted: PDF, JPG, PNG, Word, Excel and DWG. Individual file sizes are subject to storage provider limits.
        </p>
        {Object.entries(PROJECT_DOCUMENT_TYPES).map(([category, label]) => (
          <label key={category} className="block text-sm font-semibold text-gray-900">
            {label} <span className="font-normal text-gray-500">(optional)</span>
            <input className={inputClass} type="file" name={category} accept={PROJECT_DOCUMENT_ACCEPT} multiple />
          </label>
        ))}
      </fieldset>
      <label className="block text-sm font-semibold text-gray-900">
        Project description <span className="font-normal text-gray-500">(optional)</span>
        <textarea
          className={inputClass}
          name="description"
          rows={5}
          maxLength={5000}
          placeholder="Tell us anything else you would like us to know about your project."
        />
      </label>
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      {progress && <p role="status" className="text-sm text-gray-700">{progress} Please keep this window open.</p>}
      <button type="submit" disabled={submitting} className="rounded-full bg-[#EA580C] px-6 py-3 text-sm font-semibold text-white hover:bg-[#C2410C] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F59E0B] disabled:opacity-60">
        {submitting ? 'Submitting...' : 'Submit Your Project'}
      </button>
    </form>
  )
}
