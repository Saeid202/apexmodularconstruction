'use client'

/**
 * Collapsible block used for the secondary content in the option rail
 * (description, documents, variants, help). Keeps the rail scannable in a
 * ~520px column instead of one long wall of text.
 */

import { useState } from 'react'
import { ChevronDown } from 'lucide-react'

const PURPLE = '#1F2937'
const GOLD = '#D4AF37'

interface Props {
  title: string
  /** Short right-aligned hint, e.g. a count or the current pick. */
  meta?: string
  icon?: React.ReactNode
  /**
   * Sections start expanded so everything a buyer needs is visible the moment
   * the product opens; collapsing is there for tidying up, not discovery.
   */
  defaultOpen?: boolean
  /** Solid colour for the title bar. Without it the bar stays light grey. */
  accent?: string
  children: React.ReactNode
}

export function RailSection({ title, meta, icon, defaultOpen = true, accent, children }: Props) {
  const [open, setOpen] = useState(defaultOpen)

  return (
    <div
      className="overflow-hidden rounded-2xl border bg-white shadow-sm"
      style={{ borderColor: accent ?? '#E5E7EB' }}
    >
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        className={`flex w-full items-center gap-3 px-4 py-4 text-left transition-[filter] hover:brightness-110 ${
          accent ? '' : 'bg-gray-50 hover:bg-gray-100'
        }`}
        style={accent ? { backgroundColor: accent } : undefined}
      >
        {icon && (
          <span
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
            style={accent ? { backgroundColor: 'rgba(255,255,255,0.2)', color: '#fff' } : { color: PURPLE }}
          >
            {icon}
          </span>
        )}
        <span
          className={`flex-1 text-base font-extrabold uppercase tracking-wider ${
            accent ? 'text-white' : 'text-gray-800'
          }`}
        >
          {title}
        </span>
        {meta && (
          <span
            className="shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-bold"
            style={accent
              ? { backgroundColor: '#fff', color: accent }
              : { backgroundColor: `${GOLD}1F`, color: '#8A6D12' }}
          >
            {meta}
          </span>
        )}
        <ChevronDown
          className={`h-5 w-5 shrink-0 transition-transform duration-200 ${
            accent ? 'text-white' : 'text-gray-500'
          } ${open ? 'rotate-180' : ''}`}
        />
      </button>

      {open && (
        <div className="px-4 py-4 animate-in fade-in duration-200">
          {children}
        </div>
      )}
    </div>
  )
}
