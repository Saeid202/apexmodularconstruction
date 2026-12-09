'use client'

import { useEffect, useState } from 'react'
import { ExternalLink, Search, X } from 'lucide-react'
import { getProducts, type ProductWithRelations } from '@/app/actions/products'

export type WallPanelProduct = ProductWithRelations

export function getPanelTextureUrl(product: WallPanelProduct) {
  const specs = product.specifications as Record<string, string> | null
  const master = product.product_images.find((i) => i.is_master) ?? product.product_images[0]
  return specs?.texture_url || specs?.panel_texture_url || master?.url || null
}

export function WallPanelPicker({ onSelect, onClose }: { onSelect: (p: WallPanelProduct) => void; onClose: () => void }) {
  const [products, setProducts] = useState<WallPanelProduct[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')

  useEffect(() => {
    let active = true
    getProducts({ categorySlug: 'wall-panels', limit: 100 })
      .then((r) => active && setProducts(r.data ?? []))
      .finally(() => active && setLoading(false))
    return () => { active = false }
  }, [])

  const filtered = products.filter((p) => p.name.toLowerCase().includes(search.toLowerCase()))

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#102126]/60 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-labelledby="wall-panel-center-title">
      <div className="flex max-h-[min(720px,calc(100vh-2rem))] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-[#D6DFDC] bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#E3EBE8] px-5 py-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#55716A]">Material catalogue</p>
            <h2 id="wall-panel-center-title" className="mt-1 text-xl font-bold text-[#1B272B]">Wall Panel Center</h2>
            <p className="mt-1 text-sm text-[#71847E]">Choose a seller panel to apply to this house.</p>
          </div>
          <button type="button" onClick={onClose} className="rounded-lg p-2 text-[#55716A] hover:bg-[#EEF7F2]" aria-label="Close Wall Panel Center"><X className="h-5 w-5" /></button>
        </div>
        <div className="border-b border-[#E3EBE8] px-5 py-3">
          <label className="relative block">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#80938D]" />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search wall panels" autoFocus
              className="w-full rounded-lg border border-[#C9D7D2] py-2.5 pl-9 pr-3 text-sm outline-none focus:border-[#2C8065]" />
          </label>
        </div>
        <div className="min-h-0 overflow-y-auto p-5">
          {loading ? (
            <p className="py-16 text-center text-sm text-[#71847E]">Loading wall panels...</p>
          ) : filtered.length > 0 ? (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {filtered.map((p) => {
                const image = p.product_images.find((i) => i.is_master) ?? p.product_images[0]
                return (
                  <button key={p.id} type="button" onClick={() => onSelect(p)} className="overflow-hidden rounded-xl border border-[#D6DFDC] text-left transition hover:border-[#2C8065] hover:bg-[#F2FAF6]">
                    <div className="aspect-[4/3] bg-[#EEF2EF]">
                      {image?.url && <img src={image.url} alt={image.alt_text ?? p.name} className="h-full w-full object-cover" />}
                    </div>
                    <div className="p-3">
                      <p className="line-clamp-2 text-sm font-bold text-[#1B272B]">{p.name}</p>
                      <p className="mt-1 truncate text-xs text-[#71847E]">{p.sellers?.business_name ?? 'Cargoplus seller'}</p>
                      <p className="mt-2 text-sm font-bold text-[#23634F]">{p.price ? `$${p.price.toLocaleString('en-CA')} CAD` : 'Request a quote'}</p>
                    </div>
                  </button>
                )
              })}
            </div>
          ) : (
            <div className="py-16 text-center">
              <p className="text-sm font-semibold text-[#1B272B]">No wall panels found</p>
              <p className="mt-1 text-sm text-[#71847E]">Ask a seller to publish a Wall Panels product, or adjust your search.</p>
            </div>
          )}
        </div>
        <div className="flex items-center justify-between border-t border-[#E3EBE8] bg-[#F7FAF8] px-5 py-3">
          <span className="text-xs text-[#71847E]">Seller products are managed in the marketplace.</span>
          <a href="/wall-panels?returnTo=/configure-house" target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-xs font-bold text-[#23634F] hover:underline">
            Open full Wall Panel Center <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>
      </div>
    </div>
  )
}
