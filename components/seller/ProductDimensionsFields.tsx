'use client'

import type { SpecRow } from '@/components/seller/SpecificationsEditor'

const dimensions = [
  { key: 'length', label: 'L (Length)' },
  { key: 'width', label: 'W (Width)' },
  { key: 'height', label: 'H (Height)' },
] as const

export function ProductDimensionsFields({
  specs,
  onChange,
}: {
  specs: SpecRow[]
  onChange: (specs: SpecRow[]) => void
}) {
  return (
    <fieldset className="space-y-2">
      <legend className="text-sm font-semibold text-gray-700">3.3 Dimensions (mm)</legend>
      <p className="text-xs text-gray-500">
        Enter dimensions in millimetres. Existing values in other units are shown as saved.
      </p>
      <div className="grid gap-4 sm:grid-cols-3">
        {dimensions.map(({ key, label }) => {
          const value = specs.find((spec) => spec.key.toLowerCase() === key)?.value ?? ''
          const displayValue = value.replace(/^(\d+(?:\.\d*)?)\s*mm$/i, '$1')

          return (
            <label key={key} className="space-y-1">
              <span className="block text-xs font-semibold text-gray-500">{label}</span>
              <input
                type="text"
                inputMode="decimal"
                value={displayValue}
                onChange={(event) => {
                  const next = event.target.value
                  const stored = /^\d+(?:\.\d*)?$/.test(next) ? `${next}mm` : next
                  const index = specs.findIndex((spec) => spec.key.toLowerCase() === key)
                  if (!stored.trim()) {
                    onChange(specs.filter((spec) => spec.key.toLowerCase() !== key))
                  } else if (index === -1) {
                    onChange([...specs, { key, value: stored }])
                  } else {
                    onChange(specs.map((spec, i) => i === index ? { ...spec, value: stored } : spec))
                  }
                }}
                placeholder="mm"
                className="w-full rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-sm text-gray-900 placeholder:text-gray-400 focus:border-transparent focus:outline-none focus:ring-2 focus:ring-[#1F2937]"
              />
            </label>
          )
        })}
      </div>
    </fieldset>
  )
}
