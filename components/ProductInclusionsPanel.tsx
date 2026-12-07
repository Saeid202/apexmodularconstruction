'use client'

/**
 * Seller-authored detail about the unit: what's in the box, certifications and
 * the specification sheet.
 *
 * Rendered as stacked collapsible sections so it fits the configurator's option
 * rail, where a three-tab header would be too cramped.
 */

import { FileText, ListChecks, Ruler, ShieldCheck } from 'lucide-react'
import { RailSection } from '@/components/product/configurator/RailSection'

const PURPLE = '#1F2937'
const GOLD = '#D4AF37'

interface Certificate {
  id: string
  title: string
  description: string
  file_url?: string
}

interface ProductInclusionsPanelProps {
  whatIsIncluded?: string[] | null
  certificatesStandards?: Certificate[] | null
  specifications?: Record<string, string> | null
}

const INCLUDED_EMOJIS: Array<[RegExp, string]> = [
  [/kitchen|cabinet|sink|stove/i, '🍳'],
  [/bath|shower|toilet|wc|washroom/i, '🚿'],
  [/bed/i, '🛏️'],
  [/door/i, '🚪'],
  [/window/i, '🪟'],
  [/light|lamp|led/i, '💡'],
  [/electric|wiring|socket|outlet|panel|breaker/i, '🔌'],
  [/plumb|pipe|water|tap|faucet/i, '🚰'],
  [/air|a\/c|hvac|heat|cool/i, '❄️'],
  [/floor/i, '🪵'],
  [/wall|insulat|roof|ceiling/i, '🧱'],
  [/furniture|table|chair|sofa/i, '🛋️'],
  [/lock|key|security/i, '🔐'],
  [/manual|guide|instruction|document/i, '📘'],
  [/hardware|screw|bolt|fasten|tool/i, '🔩'],
  [/ship|deliver|transport|crane/i, '🚚'],
]

function includedEmoji(item: string): string {
  return INCLUDED_EMOJIS.find(([pattern]) => pattern.test(item))?.[1] ?? '✅'
}

const downloadLinkClass =
  'inline-flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-bold transition-opacity hover:opacity-90'

const downloadLinkStyle = {
  backgroundColor: `${GOLD}15`,
  color: '#8A6D12',
  border: `1px solid ${GOLD}55`,
} as const

export function ProductInclusionsPanel({
  whatIsIncluded,
  certificatesStandards,
  specifications,
}: ProductInclusionsPanelProps) {
  const included = whatIsIncluded ?? []
  const certificates = certificatesStandards ?? []

  const specText = specifications?.['_specification_text'] || ''
  const specFileUrl = specifications?.['_specification_file_url'] || null
  const specFileName = specifications?.['_specification_file_name'] || null

  const legacySize = specifications?.['Size'] || specifications?.['size'] || ''
  const legacyDimensions = legacySize.match(/^(\d+(?:\.\d+)?)\s*(mm|cm|m|ft|')?\s*[x×]\s*(\d+(?:\.\d+)?)\s*(mm|cm|m|ft|')?$/i)

  // The three underscore-prefixed keys are storage for the rich-text and file
  // fields, not real specifications, so they never appear in the table.
  const kvSpecs = Object.entries(specifications ?? {}).filter(
    ([key]) =>
      key !== '_size_options' &&
      key !== '_specification_text' &&
      key !== '_specification_file_url' &&
      key !== '_specification_file_name' &&
      key.toLowerCase() !== 'size' &&
      key !== 'ar_glb_url' &&
      key !== 'ar_usdz_url' &&
      key !== 'sketchfab_embed_url' &&
      key !== 'id' &&
      key !== 'created_at'
  )

  if (legacyDimensions && !kvSpecs.some(([key]) => key.toLowerCase() === 'width')) {
    kvSpecs.unshift(['Width', `${legacyDimensions[1]}${legacyDimensions[2] || ''}`])
  }
  if (legacyDimensions && !kvSpecs.some(([key]) => key.toLowerCase() === 'length')) {
    kvSpecs.splice(1, 0, ['Length', `${legacyDimensions[3]}${legacyDimensions[4] || ''}`])
  }

  const hasSpecs = kvSpecs.length > 0 || Boolean(specText) || Boolean(specFileUrl)

  return (
    <div className="flex flex-col gap-3">
      <RailSection
        title="📦 What's Included"
        accent="#0F766E"
        icon={<ListChecks className="h-5 w-5" />}
        meta={included.length > 0 ? `${included.length} items` : undefined}
      >
        {included.length > 0 ? (
          <ul className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {included.map((item, index) => (
              <li
                key={index}
                className="flex items-center gap-3 rounded-xl border border-teal-100 bg-teal-50/60 px-3 py-2.5"
              >
                <span
                  aria-hidden="true"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white text-lg shadow-sm"
                >
                  {includedEmoji(item)}
                </span>
                <span className="text-[15px] font-bold leading-snug tracking-tight text-gray-900">
                  {item}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-xs italic text-gray-400">
            No inclusions listed by the seller for this unit.
          </p>
        )}
      </RailSection>

      <RailSection
        title="🛡️ Certificates & Standards"
        accent="#1D4ED8"
        icon={<ShieldCheck className="h-5 w-5" />}
        meta={certificates.length > 0 ? `${certificates.length}` : undefined}
      >
        {certificates.length > 0 ? (
          <div className="flex flex-col gap-4">
            {certificates.map((cert) => (
              <div
                key={cert.id}
                className="border-b pb-4 last:border-b-0 last:pb-0"
                style={{ borderColor: `${GOLD}22` }}
              >
                <h4 className="mb-1 text-sm font-black tracking-tight" style={{ color: PURPLE }}>
                  {cert.title}
                </h4>
                <p className="mb-2 text-xs leading-relaxed text-gray-600">{cert.description}</p>
                {cert.file_url && (
                  <a
                    href={cert.file_url}
                    download
                    target="_blank"
                    rel="noopener noreferrer"
                    className={downloadLinkClass}
                    style={downloadLinkStyle}
                  >
                    <FileText className="h-3.5 w-3.5" />
                    Download Certificate
                  </a>
                )}
              </div>
            ))}
          </div>
        ) : (
          <p className="text-xs italic text-gray-400">
            No certificates or standards registered by the seller for this unit.
          </p>
        )}
      </RailSection>

      <RailSection title="📐 Specification" accent="#B45309" icon={<Ruler className="h-5 w-5" />}>
        {hasSpecs ? (
          <div className="flex flex-col gap-4">
            {kvSpecs.length > 0 && (
              <dl className="grid grid-cols-1 gap-x-5 gap-y-2.5 sm:grid-cols-2">
                {kvSpecs.map(([key, value]) => (
                  <div
                    key={key}
                    className="flex flex-col border-b border-gray-100 pb-1.5 last:border-0"
                  >
                    <dt className="text-[10px] font-black uppercase tracking-wider text-gray-400">
                      {key}
                    </dt>
                    <dd className="mt-0.5 text-sm font-semibold text-gray-700">{value}</dd>
                  </div>
                ))}
              </dl>
            )}

            {specText && (
              <div
                className="prose prose-sm max-w-none text-sm leading-relaxed text-gray-600"
                dangerouslySetInnerHTML={{ __html: specText }}
              />
            )}

            {specFileUrl && (
              <a
                href={specFileUrl}
                download
                target="_blank"
                rel="noopener noreferrer"
                className={downloadLinkClass}
                style={downloadLinkStyle}
              >
                <FileText className="h-3.5 w-3.5" />
                Specification Sheet ({specFileName || 'PDF'})
              </a>
            )}
          </div>
        ) : (
          <p className="text-xs italic text-gray-400">
            No specifications listed by the seller for this unit.
          </p>
        )}
      </RailSection>
    </div>
  )
}
