'use client'

import { useEffect, useRef, useState } from 'react'
import { ImagePlus } from 'lucide-react'
import { HOUSE_SIZES, MAX_SIZE_IMAGES, parseSizeOptions, type HouseSize, type HouseSizeOption } from '@/lib/product/size-options'
import { uploadProductImage } from '@/lib/uploadProductImage'
import { createBrowserClient } from '@/lib/supabase/client'
import { SpecificationsEditor, type SpecRow } from '@/components/seller/SpecificationsEditor'
import { RichTextEditor } from '@/components/seller/RichTextEditor'
import { enrichProductFromImage } from '@/app/actions/product-enrichment'

export interface HouseSizeDraft {
  size: HouseSize
  price: string
  length: string
  width: string
  height: string
  title?: string
  images: string[]
  files: File[]
  specs: SpecRow[]
  specificationText: string
  specificationFileUrl: string | null
  specificationFileName: string | null
  specificationFile: File | null
}

export function sizeOptionsToDrafts(options: HouseSizeOption[]): HouseSizeDraft[] {
  return options.map((option) => {
    const storedSpecs = option.specifications ?? {}
    return {
      ...option,
      price: String(option.price),
      length: String(option.length),
      width: String(option.width),
      height: String(option.height),
      images: [...option.images],
      files: [],
      specs: Object.entries(storedSpecs)
        .filter(([key]) => ![
          '_specification_text',
          '_specification_file_url',
          '_specification_file_name',
        ].includes(key) && key.toLowerCase() !== 'thickness')
        .map(([key, value]) => ({ key, value })),
      specificationText: storedSpecs['_specification_text'] ?? '',
      specificationFileUrl: storedSpecs['_specification_file_url'] ?? null,
      specificationFileName: storedSpecs['_specification_file_name'] ?? null,
      specificationFile: null,
    }
  })
}

export function validateSizeOptionDraft(draft: HouseSizeDraft): void {
  if (![draft.price, draft.length, draft.width, draft.height].every((value) =>
    value.trim() !== '' && Number.isFinite(Number(value)) && Number(value) > 0
  )) {
    throw new Error(`Enter a positive price and all dimensions for ${draft.size}.`)
  }
  if (draft.images.length + draft.files.length === 0) {
    throw new Error(`Add at least one photo for ${draft.size}.`)
  }
  if (draft.images.length + draft.files.length > MAX_SIZE_IMAGES) {
    throw new Error(`Add no more than ${MAX_SIZE_IMAGES} photos for ${draft.size}.`)
  }
  if (Math.abs(Number(draft.price) * 100 - Math.round(Number(draft.price) * 100)) >= 0.000001) {
    throw new Error(`Enter a price with at most two decimal places for ${draft.size}.`)
  }
}

async function uploadSpecificationFile(file: File, userId: string, size: HouseSize): Promise<string> {
  const supabase = createBrowserClient()
  const extension = file.name.includes('.') ? file.name.split('.').pop()!.toLowerCase() : 'pdf'
  const path = `documents/${userId}/${Date.now()}_${size}_${Math.random().toString(36).slice(2)}.${extension}`
  const { error } = await supabase.storage
    .from('product-images')
    .upload(path, file, { contentType: file.type, upsert: false })

  if (error) throw new Error(`Specification sheet upload failed for ${size}: ${error.message}`)

  return supabase.storage.from('product-images').getPublicUrl(path).data.publicUrl
}

export async function uploadSizeOptions(drafts: HouseSizeDraft[], userId: string): Promise<HouseSizeOption[]> {
  drafts.forEach(validateSizeOptionDraft)

  const sortedDrafts = [...drafts].sort((a, b) => HOUSE_SIZES.indexOf(a.size) - HOUSE_SIZES.indexOf(b.size))
  const options = await Promise.all(sortedDrafts.map(async (draft, index) => {
    const specifications: Record<string, string> = Object.fromEntries(
      draft.specs
        .filter(({ key, value }) =>
          key.trim() &&
          value.trim() &&
          key.toLowerCase() !== 'thickness'
        )
        .map(({ key, value }) => [key, value])
    )
    const specificationFileUrl = draft.specificationFile
      ? await uploadSpecificationFile(draft.specificationFile, userId, draft.size)
      : draft.specificationFileUrl

    if (draft.specificationText.trim()) {
      specifications['_specification_text'] = draft.specificationText
    }
    if (specificationFileUrl) {
      specifications['_specification_file_url'] = specificationFileUrl
      specifications['_specification_file_name'] = draft.specificationFile?.name ?? draft.specificationFileName ?? ''
    }

    return {
      size: draft.size,
      price: Number(draft.price),
      length: Number(draft.length),
      width: Number(draft.width),
      height: Number(draft.height),
      ...(draft.title?.trim() ? { title: draft.title.trim() } : {}),
      images: [
        ...draft.images,
        ...await Promise.all(draft.files.map((file, fileIndex) =>
          uploadProductImage(file, userId, 1000 + index * 100 + fileIndex)
        )),
      ],
      ...(Object.keys(specifications).length > 0 ? { specifications } : {}),
    }
  }))
  return parseSizeOptions(JSON.stringify(options))
}

function PendingPhoto({ file, size, number }: { file: File; size: HouseSize; number: number }) {
  const imageRef = useRef<HTMLImageElement>(null)

  useEffect(() => {
    const url = URL.createObjectURL(file)
    if (imageRef.current) imageRef.current.src = url
    return () => URL.revokeObjectURL(url)
  }, [file])

  return (
    // Local file previews cannot use the Next.js image optimizer.
    // eslint-disable-next-line @next/next/no-img-element
    <img ref={imageRef} alt={`${size} photo ${number}: ${file.name}`} className="h-full w-full object-contain" />
  )
}

export function HouseSizeOptionsEditor({
  options,
  onChange,
  onSaveOption,
}: {
  options: HouseSizeDraft[]
  onChange: (options: HouseSizeDraft[]) => void
  onSaveOption?: (option: HouseSizeDraft) => Promise<HouseSizeOption>
}) {
  const [scanningSize, setScanningSize] = useState<HouseSize | null>(null)
  const [scanErrors, setScanErrors] = useState<Partial<Record<HouseSize, string>>>({})
  const [activeSize, setActiveSize] = useState<HouseSize | null>(options[0]?.size ?? null)
  const [savedSizes, setSavedSizes] = useState(() => new Set(options.map(({ size }) => size)))
  const [savingSize, setSavingSize] = useState<HouseSize | null>(null)
  const [saveErrors, setSaveErrors] = useState<Partial<Record<HouseSize, string>>>({})
  const orderedOptions = [...options].sort(
    (a, b) => HOUSE_SIZES.indexOf(a.size) - HOUSE_SIZES.indexOf(b.size)
  )

  function update(size: HouseSize, changes: Partial<HouseSizeDraft>) {
    onChange(options.map((option) => option.size === size ? { ...option, ...changes } : option))
    setSavedSizes((saved) => {
      const next = new Set(saved)
      next.delete(size)
      return next
    })
    setSaveErrors((errors) => ({ ...errors, [size]: '' }))
  }

  async function saveOption(option: HouseSizeDraft) {
    setSaveErrors((errors) => ({ ...errors, [option.size]: '' }))
    setSavingSize(option.size)
    try {
      validateSizeOptionDraft(option)
      if (onSaveOption) {
        const savedOption = await onSaveOption(option)
        const savedDraft = sizeOptionsToDrafts([savedOption])[0]
        onChange(options.map((item) => item.size === option.size ? savedDraft : item))
      }
      setSavedSizes((saved) => new Set(saved).add(option.size))
    } catch (error) {
      setSaveErrors((errors) => ({
        ...errors,
        [option.size]: error instanceof Error ? error.message : String(error),
      }))
    } finally {
      setSavingSize(null)
    }
  }

  async function scanSpecifications(option: HouseSizeDraft) {
    setScanErrors((errors) => ({ ...errors, [option.size]: '' }))
    const imageFile = option.files[0]
    const imageUrl = option.images[0]

    if (!imageFile && !imageUrl) {
      setScanErrors((errors) => ({
        ...errors,
        [option.size]: `Add a photo to ${option.size} before scanning specifications.`,
      }))
      return
    }

    setScanningSize(option.size)
    try {
      let imageInput: { url?: string; base64?: string }
      if (imageFile) {
        const reader = new FileReader()
        const base64 = await new Promise<string>((resolve, reject) => {
          reader.onload = () => {
            if (typeof reader.result !== 'string') {
              reject(new Error('Could not read the selected photo.'))
              return
            }
            const encoded = reader.result.split(',')[1]
            if (!encoded) {
              reject(new Error('Could not read the selected photo.'))
              return
            }
            resolve(encoded)
          }
          reader.onerror = () => reject(reader.error ?? new Error('Could not read the selected photo.'))
          reader.readAsDataURL(imageFile)
        })
        imageInput = { base64 }
      } else {
        imageInput = { url: imageUrl }
      }

      const result = await enrichProductFromImage(imageInput)
      if (!result.success || !result.specs) {
        throw new Error(result.error || 'AI could not read specifications from this photo.')
      }

      const nextSpecs = [...option.specs]
      result.specs.forEach((spec: SpecRow) => {
        if (!nextSpecs.some((existing) => existing.key.toLowerCase() === spec.key.toLowerCase())) {
          nextSpecs.push(spec)
        }
      })
      update(option.size, { specs: nextSpecs })
    } catch (error) {
      setScanErrors((errors) => ({
        ...errors,
        [option.size]: error instanceof Error ? error.message : String(error),
      }))
    } finally {
      setScanningSize(null)
    }
  }

  return (
    <div className="space-y-4">
      <div>
        <p className="text-sm font-semibold text-gray-700">House size options</p>
        <p className="mt-1 text-xs text-gray-500">
          The main product is the default 20ft size. Add other sizes with their own price per unit, dimensions, photos and specifications. Size-specific details appear only when that size is selected.
        </p>
        <p className="mt-1 text-xs text-gray-500">
          {onSaveOption
            ? 'Save each size to update the listing immediately.'
            : 'Save each size to keep it in this form, then save the listing to publish your changes.'}
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        {HOUSE_SIZES.filter((size) => !options.some((option) => option.size === size)).map((size) => (
          <button
            key={size}
            type="button"
            disabled={savingSize !== null}
            onClick={() => {
              onChange([...options, {
                size,
                price: '',
                length: '',
                width: '',
                height: '',
                images: [],
                files: [],
                specs: [],
                specificationText: '',
                specificationFileUrl: null,
                specificationFileName: null,
                specificationFile: null,
              }])
              setActiveSize(size)
              setSavedSizes((saved) => {
                const next = new Set(saved)
                next.delete(size)
                return next
              })
            }}
            className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm font-semibold text-gray-800 hover:bg-amber-100"
          >
            + {size}
          </button>
        ))}
      </div>
      {options.length > 0 && (
        <div>
          <div role="tablist" aria-label="House size options" className="flex gap-2 overflow-x-auto border-b border-gray-200">
            {orderedOptions.map((option) => (
              <button
                key={option.size}
                id={`size-tab-${option.size}`}
                type="button"
                role="tab"
                aria-selected={activeSize === option.size}
                aria-controls={`size-panel-${option.size}`}
                disabled={savingSize !== null}
                onClick={() => setActiveSize(option.size)}
                onKeyDown={(event) => {
                  const currentIndex = orderedOptions.findIndex((item) => item.size === option.size)
                  const nextIndex = event.key === 'ArrowRight'
                    ? (currentIndex + 1) % orderedOptions.length
                    : event.key === 'ArrowLeft'
                        ? (currentIndex - 1 + orderedOptions.length) % orderedOptions.length
                      : event.key === 'Home'
                        ? 0
                        : event.key === 'End'
                          ? orderedOptions.length - 1
                          : -1
                  if (nextIndex >= 0) {
                    event.preventDefault()
                    const nextSize = orderedOptions[nextIndex].size
                    setActiveSize(nextSize)
                    document.getElementById(`size-tab-${nextSize}`)?.focus()
                  }
                }}
                className={`shrink-0 border-b-2 px-4 py-2.5 text-sm font-semibold transition-colors ${
                  activeSize === option.size
                    ? 'border-amber-500 text-gray-900'
                    : 'border-transparent text-gray-500 hover:text-gray-800'
                }`}
              >
                {option.size}
                <span className="ml-2 text-xs font-normal text-gray-500">
                  {savedSizes.has(option.size) ? 'Saved' : 'Not saved'}
                </span>
              </button>
            ))}
          </div>
          {orderedOptions.map((option) => activeSize === option.size && (
        <fieldset
          key={option.size}
          id={`size-panel-${option.size}`}
          role="tabpanel"
          aria-labelledby={`size-tab-${option.size}`}
          disabled={savingSize !== null}
          className="space-y-3 rounded-b-xl border border-t-0 border-gray-200 p-4"
        >
          <label className="block space-y-1">
            <span className="block text-xs font-semibold text-gray-600">{option.size} title (optional)</span>
            <input
              type="text"
              maxLength={150}
              value={option.title ?? ''}
              placeholder={`e.g. ${option.size} Slant Roof Expandable House (1 Bedroom, 1 Bathroom)`}
              onChange={(event) => update(option.size, { title: event.target.value })}
              className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm"
            />
          </label>
          <div className="grid gap-3 sm:grid-cols-4">
            {([
              ['price', 'Price (CAD)'],
              ['length', 'Length (mm)'],
              ['width', 'Width (mm)'],
              ['height', 'Height (mm)'],
            ] as const).map(([field, label]) => (
              <label key={field} className="space-y-1">
                <span className="block text-xs font-semibold text-gray-600">{label}</span>
                <input
                  type="number"
                  min="0.01"
                  step={field === 'price' ? '0.01' : 'any'}
                  required
                  value={option[field]}
                  onChange={(event) => update(option.size, { [field]: event.target.value })}
                  className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm"
                />
              </label>
            ))}
          </div>
          <div className="space-y-3 rounded-xl border border-gray-200 bg-gray-50 p-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="text-sm font-semibold text-gray-900">{option.size} photos</p>
                <p className="mt-1 text-xs text-gray-500">The first photo is shown first on the product page.</p>
              </div>
              <span className="text-xs text-gray-500">{option.images.length + option.files.length} / {MAX_SIZE_IMAGES} photos</span>
            </div>
            <label className="flex cursor-pointer items-center justify-center gap-3 rounded-xl border-2 border-dashed border-amber-300 bg-white px-4 py-5 text-sm font-semibold text-gray-700 transition-colors hover:border-amber-500 hover:bg-amber-50 focus-within:ring-2 focus-within:ring-amber-500 focus-within:ring-offset-2">
              <ImagePlus className="h-5 w-5 text-amber-600" aria-hidden="true" />
              <span>Choose photos</span>
              <input
                type="file"
                accept="image/*"
                multiple
                aria-label={`Choose photos for ${option.size}`}
                className="sr-only"
                onChange={(event) => {
                  update(option.size, { files: [...option.files, ...Array.from(event.target.files ?? [])] })
                  event.target.value = ''
                }}
              />
            </label>
            {(option.images.length > 0 || option.files.length > 0) && (
              <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                {option.images.map((url, index) => (
                  <li key={`${url}-${index}`} className="overflow-hidden rounded-lg border border-gray-200 bg-white">
                    <a href={url} target="_blank" rel="noopener noreferrer" className="block aspect-[4/3] bg-gray-100" aria-label={`Open ${option.size} saved photo ${index + 1}`}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={url} alt={`${option.size} saved photo ${index + 1}`} className="h-full w-full object-contain" />
                    </a>
                    <div className="flex items-center justify-between gap-2 p-2 text-xs">
                      <span className="text-gray-600">{index === 0 ? 'First photo' : `Photo ${index + 1}`}</span>
                      <button type="button" aria-label={`Remove ${option.size} saved photo ${index + 1}`} className="font-semibold text-red-700 underline" onClick={() => update(option.size, { images: option.images.filter((_, i) => i !== index) })}>Remove</button>
                    </div>
                  </li>
                ))}
                {option.files.map((file, index) => (
                  <li key={`${file.name}-${index}`} className="overflow-hidden rounded-lg border border-gray-200 bg-white">
                    <div className="aspect-[4/3] bg-gray-100">
                      <PendingPhoto file={file} size={option.size} number={option.images.length + index + 1} />
                    </div>
                    <div className="flex items-center justify-between gap-2 p-2 text-xs">
                      <span className="min-w-0 truncate text-gray-600" title={file.name}>{file.name}</span>
                      <button type="button" aria-label={`Remove ${option.size} new photo ${index + 1}: ${file.name}`} className="shrink-0 font-semibold text-red-700 underline" onClick={() => update(option.size, { files: option.files.filter((_, i) => i !== index) })}>Remove</button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div className="space-y-4 rounded-xl border border-amber-200 bg-amber-50/40 p-4">
            <div>
              <p className="text-sm font-semibold text-gray-900">{option.size} specifications</p>
              <p className="mt-1 text-xs text-gray-500">These details are shown only when this size is selected.</p>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-dashed border-gray-200 bg-white p-3">
              <p className="text-xs text-gray-500">Use a {option.size} photo to suggest specification fields.</p>
              <button
                type="button"
                onClick={() => scanSpecifications(option)}
                disabled={scanningSize !== null}
                className="rounded-lg bg-gray-900 px-3 py-2 text-xs font-semibold text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {scanningSize === option.size ? 'Scanning photo…' : `Scan ${option.size} photo with AI`}
              </button>
              {scanErrors[option.size] && (
                <p role="alert" className="w-full text-xs font-medium text-red-700">{scanErrors[option.size]}</p>
              )}
            </div>
            <SpecificationsEditor
              specs={option.specs}
              onChange={(specs) => update(option.size, { specs })}
              showDimensions={false}
              showThickness={false}
            />
            <div className="space-y-1.5">
              <p className="text-xs font-semibold text-gray-600">Specification details</p>
              <RichTextEditor
                value={option.specificationText}
                onChange={(specificationText) => update(option.size, { specificationText })}
                placeholder={`Write specifications for ${option.size}...`}
              />
            </div>
            <div className="space-y-2">
              <p className="text-xs font-semibold text-gray-600">Specification sheet</p>
              {option.specificationFileUrl && (
                <div className="flex items-center justify-between gap-3 text-xs">
                  <a
                    href={option.specificationFileUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-w-0 truncate font-medium text-blue-700 underline"
                  >
                    {option.specificationFileName || 'View saved specification sheet'}
                  </a>
                  <button
                    type="button"
                    className="shrink-0 font-semibold text-red-700 underline"
                    onClick={() => update(option.size, {
                      specificationFileUrl: null,
                      specificationFileName: null,
                    })}
                  >
                    Remove
                  </button>
                </div>
              )}
              {option.specificationFile && (
                <div className="flex items-center justify-between gap-3 text-xs">
                  <p className="min-w-0 truncate text-gray-600">{option.specificationFile.name}</p>
                  <button
                    type="button"
                    className="shrink-0 font-semibold text-red-700 underline"
                    onClick={() => update(option.size, { specificationFile: null })}
                  >
                    Remove selected file
                  </button>
                </div>
              )}
              <input
                type="file"
                accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                aria-label={`Choose a specification sheet for ${option.size}`}
                onChange={(event) => {
                  const file = event.target.files?.[0] ?? null
                  if (file) update(option.size, { specificationFile: file })
                  event.target.value = ''
                }}
                className="block w-full text-xs text-gray-600 file:mr-3 file:rounded-lg file:border-0 file:bg-white file:px-3 file:py-2 file:text-xs file:font-semibold file:text-gray-700"
              />
            </div>
          </div>
          <button
            type="button"
            className="text-xs font-semibold text-red-700 underline"
            onClick={() => {
              const nextOptions = options.filter((item) => item.size !== option.size)
              onChange(nextOptions)
              if (activeSize === option.size) setActiveSize(nextOptions[0]?.size ?? null)
              setSavedSizes((saved) => {
                const next = new Set(saved)
                next.delete(option.size)
                return next
              })
            }}
          >
            Remove {option.size} option
          </button>
          <div className="flex flex-wrap items-center gap-3 border-t border-gray-200 pt-4">
            <button
              type="button"
              onClick={() => saveOption(option)}
              disabled={savingSize !== null}
              className="rounded-lg bg-gray-900 px-4 py-2 text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {savingSize === option.size ? 'Saving…' : `Save ${option.size}`}
            </button>
            {savedSizes.has(option.size) && !saveErrors[option.size] && (
              <span role="status" className="text-sm font-medium text-green-700">Saved</span>
            )}
            {saveErrors[option.size] && (
              <p role="alert" className="text-sm font-medium text-red-700">{saveErrors[option.size]}</p>
            )}
          </div>
        </fieldset>
          ))}
        </div>
      )}
    </div>
  )
}
