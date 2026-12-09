'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { Check, ExternalLink, Search } from 'lucide-react'
import { WallPanelPicker, getPanelTextureUrl, type WallPanelProduct } from './WallPanelPicker'
import {
  COMPLEXITY, DEFAULT_SELECTION, FRAME_COLORS, GLASS_COLORS, IMAGE_SIZE, ROOF_COLORS, ROOF_FN, ROOF_PROFILES,
  ROOF_THUMB_FALLBACK, WALL_COLORS, WALL_FN, WALL_PATTERNS, WALL_THUMB_FALLBACK, BASE_PRICE,
  getChecks, getPricing, renderHouse, type MaskData, type PanelTexture, type Selection,
} from '@/lib/configure-house'

const PANEL_IMPORT_KEY = 'cargoplus:building-designer:wall-panel'
const PANEL_SELECTION_KEY = 'cargoplus:configure-house:selected-wall-panel'

// Route remote images through next/image so the canvas stays same-origin and readable.
const sameOriginImage = (url: string) => (/^https?:/.test(url) ? `/_next/image?url=${encodeURIComponent(url)}&w=640&q=75` : url)

async function buildPanelTexture(url: string): Promise<PanelTexture> {
  const img = await loadImage(sameOriginImage(url))
  const w = 240
  const h = Math.max(60, Math.min(480, Math.round((w * img.naturalHeight) / img.naturalWidth)))
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const x = c.getContext('2d', { willReadFrequently: true })!
  x.drawImage(img, 0, 0, w, h)
  return { w, h, data: x.getImageData(0, 0, w, h).data }
}

const money = (n: number) => n.toLocaleString('en-CA', { style: 'currency', currency: 'CAD', maximumFractionDigits: 0 })

const loadImage = (src: string) =>
  new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = reject
    img.src = src
  })

function grab(img: HTMLImageElement) {
  const { w, h } = IMAGE_SIZE
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const x = c.getContext('2d', { willReadFrequently: true })!
  x.drawImage(img, 0, 0, w, h)
  return x.getImageData(0, 0, w, h).data
}

function Thumb({ fn }: { fn: (x: number, y: number) => number }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const ctx = ref.current?.getContext('2d')
    if (!ctx) return
    const d = ctx.createImageData(84, 52)
    for (let y = 0; y < 52; y++) {
      for (let x = 0; x < 84; x++) {
        const v = Math.min(255, fn(x, y) * 190)
        const p = (y * 84 + x) * 4
        d.data[p] = d.data[p + 1] = d.data[p + 2] = v
        d.data[p + 3] = 255
      }
    }
    ctx.putImageData(d, 0, 0)
  }, [fn])
  return <canvas ref={ref} width={84} height={52} className="h-auto w-full rounded" />
}

type Swatch = { id: string; label: string; chip: string }

function SwatchRow({ title, items, value, onChange }: { title: string; items: Swatch[]; value: string; onChange: (id: string) => void }) {
  const current = items.find((i) => i.id === value)
  return (
    <div>
      <p className="mb-2 text-xs font-bold uppercase tracking-[0.14em] text-[#55716A]">{title} — {current?.label}</p>
      <div className="flex flex-wrap gap-2.5">
        {items.map((i) => (
          <button key={i.id} type="button" title={i.label} aria-label={i.label} aria-pressed={value === i.id} onClick={() => onChange(i.id)}
            style={{ background: i.chip }}
            className={`h-9 w-9 rounded-full border border-black/10 ${value === i.id ? 'outline outline-2 outline-offset-2 outline-[#2C8065]' : ''}`} />
        ))}
      </div>
    </div>
  )
}

function PatternRow({ title, items, value, fns, fallback, onChange, custom }: {
  title: string
  items: readonly (readonly [string, string])[]
  value: string
  fns: Record<string, ((x: number, y: number) => number) | undefined>
  fallback: (x: number, y: number) => number
  onChange: (id: string) => void
  custom?: { replaces: string; label: string; image: string | null }
}) {
  const current = custom && value === 'panel' ? ([ 'panel', custom.label ] as const) : items.find((i) => i[0] === value)
  return (
    <div>
      <p className="mb-2 text-xs font-bold uppercase tracking-[0.14em] text-[#55716A]">{title} — {current?.[1]}</p>
      <div className="grid grid-cols-[repeat(auto-fill,minmax(88px,1fr))] gap-2">
        {items.map(([id, label]) => {
          const isCustom = custom?.replaces === id
          const key = isCustom ? 'panel' : id
          return (
            <button key={key} type="button" aria-pressed={value === key} onClick={() => onChange(key)}
              className={`flex flex-col items-center gap-1 rounded-lg border border-[#D6DFDC] bg-white p-1.5 text-xs ${value === key ? 'outline outline-2 outline-offset-2 outline-[#2C8065]' : ''}`}>
              {isCustom && custom.image
                ? <img src={custom.image} alt="" className="aspect-[84/52] w-full rounded object-cover" />
                : <Thumb fn={fns[id] ?? fallback} />}
              <span className="line-clamp-2">{isCustom ? custom.label : label}</span>
            </button>
          )
        })}
      </div>
    </div>
  )
}

const TABS = ['Walls', 'Roof', 'Windows'] as const

export default function HouseConfigurator() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const masks = useRef<MaskData | null>(null)
  const current = useRef<ImageData | null>(null)
  const [ready, setReady] = useState(false)
  const [failed, setFailed] = useState(false)
  const [sel, setSel] = useState<Selection>(DEFAULT_SELECTION)
  const [tab, setTab] = useState(0)
  const [panel, setPanel] = useState<WallPanelProduct | null>(null)
  const [panelTexture, setPanelTexture] = useState<PanelTexture | null>(null)
  const [panelError, setPanelError] = useState(false)
  const [pickerOpen, setPickerOpen] = useState(false)
  const [panelActive, setPanelActive] = useState(false)

  const applyPanel = useCallback((p: WallPanelProduct | null) => {
    setPanel(p)
    setPanelActive(!!p)
    setPanelError(false)
    if (!p) setPanelTexture(null)
    if (p) window.localStorage.setItem(PANEL_SELECTION_KEY, JSON.stringify(p))
    else window.localStorage.removeItem(PANEL_SELECTION_KEY)
  }, [])

  useEffect(() => {
    const data = window.localStorage.getItem(PANEL_IMPORT_KEY) || window.localStorage.getItem(PANEL_SELECTION_KEY)
    if (data) {
      try {
        const p = JSON.parse(data) as WallPanelProduct
        setPanel(p)
        setPanelActive(true)
        window.localStorage.setItem(PANEL_SELECTION_KEY, data)
        setTab(0)
      } catch {
        window.localStorage.removeItem(PANEL_SELECTION_KEY)
      }
    }
    window.localStorage.removeItem(PANEL_IMPORT_KEY)

    const receive = (e: MessageEvent) => {
      if (e.origin !== window.location.origin || e.data?.type !== PANEL_IMPORT_KEY) return
      applyPanel(e.data.panel as WallPanelProduct)
      setTab(0)
    }
    window.addEventListener('message', receive)
    return () => window.removeEventListener('message', receive)
  }, [applyPanel])

  useEffect(() => {
    const url = panel ? getPanelTextureUrl(panel) : null
    if (!url) {
      setPanelTexture(null)
      setPanelError(!!panel)
      return
    }
    let cancelled = false
    buildPanelTexture(url)
      .then((t) => !cancelled && (setPanelTexture(t), setPanelError(false)))
      .catch(() => !cancelled && (setPanelTexture(null), setPanelError(true)))
    return () => { cancelled = true }
  }, [panel])

  useEffect(() => {
    let cancelled = false
    Promise.all([loadImage('/configure-house/house.jpeg'), loadImage('/configure-house/mask-1.png'), loadImage('/configure-house/mask-2.png')])
      .then(([a, b, c]) => {
        if (cancelled) return
        const { w, h } = IMAGE_SIZE
        const N = w * h
        const d1 = grab(b)
        const d2 = grab(c)
        const m: MaskData = { base: new Uint8ClampedArray(grab(a)), mW: new Uint8Array(N), mR: new Uint8Array(N), mT: new Uint8Array(N), mG: new Uint8Array(N), sW: new Uint8Array(N), sR: new Uint8Array(N) }
        for (let i = 0, p = 0; i < N; i++, p += 4) {
          m.mW[i] = d1[p]; m.mR[i] = d1[p + 1]; m.mT[i] = d1[p + 2]
          m.mG[i] = d2[p]; m.sW[i] = d2[p + 1]; m.sR[i] = d2[p + 2]
        }
        masks.current = m
        setReady(true)
      })
      .catch(() => !cancelled && setFailed(true))
    return () => { cancelled = true }
  }, [])

  useEffect(() => {
    const cv = canvasRef.current
    if (!ready || !cv || !masks.current) return
    const frame = requestAnimationFrame(() => {
      const ctx = cv.getContext('2d')!
      current.current = new ImageData(renderHouse(masks.current!, sel, panelActive ? panelTexture : null), IMAGE_SIZE.w, IMAGE_SIZE.h)
      ctx.putImageData(current.current, 0, 0)
    })
    return () => cancelAnimationFrame(frame)
  }, [ready, sel, panelTexture, panelActive])

  const showOriginal = useCallback(() => {
    const m = masks.current
    if (m) canvasRef.current?.getContext('2d')?.putImageData(new ImageData(new Uint8ClampedArray(m.base), IMAGE_SIZE.w, IMAGE_SIZE.h), 0, 0)
  }, [])
  const showCurrent = useCallback(() => {
    if (current.current) canvasRef.current?.getContext('2d')?.putImageData(current.current, 0, 0)
  }, [])

  const set = (k: keyof Selection) => (v: string) => setSel((s) => ({ ...s, [k]: v }))
  const pricing = getPricing(sel)
  const checks = getChecks(sel)

  return (
    <main className="min-h-screen bg-[#F5F7F6] px-5 pb-12 pt-28 text-[#1B272B] sm:px-8">
      <div className="mx-auto max-w-7xl">
        <h1 className="text-2xl font-bold sm:text-3xl">Configure your home&apos;s exterior</h1>
        <p className="mt-1 text-sm text-[#71847E]">Choose it. See it. Price it.</p>

        <div className="mt-5 grid gap-4 lg:grid-cols-[minmax(0,1.6fr)_minmax(300px,1fr)]">
          <section className="rounded-2xl border border-[#D6DFDC] bg-white p-3 shadow-sm">
            <div className="relative">
              <canvas ref={canvasRef} width={IMAGE_SIZE.w} height={IMAGE_SIZE.h} className="block h-auto w-full rounded-xl bg-[#DDE9E5]" />
              {!ready && <div className="absolute inset-0 flex items-center justify-center text-sm text-[#55716A]">{failed ? 'Could not load the house image.' : 'Loading house…'}</div>}
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" onPointerDown={showOriginal} onPointerUp={showCurrent} onPointerLeave={showCurrent} onPointerCancel={showCurrent} className="rounded-lg border border-[#D6DFDC] px-3 py-2 text-sm font-semibold hover:bg-[#F5F7F6]">Hold to compare with original</button>
              <button type="button" onClick={() => { setSel(DEFAULT_SELECTION); setPanelActive(false) }} className="rounded-lg border border-[#D6DFDC] px-3 py-2 text-sm font-semibold hover:bg-[#F5F7F6]">Reset</button>
            </div>
          </section>

          <section className="rounded-2xl border border-[#D6DFDC] bg-white p-4 shadow-sm">
            <div className="flex gap-1.5" role="tablist">
              {TABS.map((t, i) => (
                <button key={t} type="button" role="tab" aria-selected={tab === i} onClick={() => setTab(i)}
                  className={`flex-1 rounded-lg border px-3 py-2 text-sm font-bold ${tab === i ? 'border-[#2C8065] bg-[#2C8065] text-white' : 'border-[#D6DFDC] hover:bg-[#F5F7F6]'}`}>{t}</button>
              ))}
            </div>
            <div className="mt-4 space-y-5">
              {tab === 0 && (<>
                <SwatchRow title="Panel color" items={WALL_COLORS} value={sel.wc} onChange={set('wc')} />
                <PatternRow title="Surface pattern" items={WALL_PATTERNS} value={panel && panelActive ? 'panel' : sel.wp} fns={WALL_FN} fallback={WALL_THUMB_FALLBACK}
                  custom={panel ? { replaces: 'layers', label: panel.name, image: getPanelTextureUrl(panel) } : undefined}
                  onChange={(v) => { if (v === 'panel') setPanelActive(true); else { setPanelActive(false); set('wp')(v) } }} />
                <div>
                  <p className="mb-2 text-xs font-bold uppercase tracking-[0.14em] text-[#55716A]">Real wall panel</p>
                  {panel && (
                    <div className="mb-2 flex items-center gap-3 rounded-lg border border-[#B7D7C8] bg-[#F2FAF6] p-2">
                      <div className="h-12 w-14 shrink-0 overflow-hidden rounded-md bg-[#D8C8A8]">
                        {getPanelTextureUrl(panel) && <img src={getPanelTextureUrl(panel) ?? ''} alt="" className="h-full w-full object-cover" />}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-bold">{panel.name}</p>
                        <p className="truncate text-[10px] text-[#55716A]">{panelError ? 'Could not load this panel image' : 'Imported from Wall Panel Center'}</p>
                      </div>
                      <button type="button" onClick={() => applyPanel(null)} className="text-xs font-bold text-[#A7654B] hover:text-[#7C3F2D]">Remove</button>
                      <Check className="h-4 w-4 shrink-0 text-[#2C8065]" />
                    </div>
                  )}
                  <button type="button" onClick={() => setPickerOpen(true)} className="flex w-full items-center justify-center gap-2 rounded-lg border border-[#2C8065] px-3 py-2.5 text-sm font-bold text-[#23634F] transition-colors hover:bg-[#EEF7F2]">
                    <Search className="h-4 w-4" />
                    Browse Wall Panel Center
                    <ExternalLink className="h-3.5 w-3.5" />
                  </button>
                </div>
              </>)}
              {tab === 1 && (<>
                <SwatchRow title="Roof color" items={ROOF_COLORS} value={sel.rc} onChange={set('rc')} />
                <PatternRow title="Roof profile" items={ROOF_PROFILES} value={sel.rp} fns={ROOF_FN} fallback={ROOF_THUMB_FALLBACK} onChange={set('rp')} />
              </>)}
              {tab === 2 && (<>
                <SwatchRow title="Frame & trim" items={FRAME_COLORS} value={sel.fc} onChange={set('fc')} />
                <SwatchRow title="Glass" items={GLASS_COLORS} value={sel.gc} onChange={set('gc')} />
              </>)}
            </div>
          </section>

          <section className="grid gap-6 rounded-2xl border border-[#D6DFDC] bg-white p-5 shadow-sm sm:grid-cols-2 lg:col-span-2">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#55716A]">Indicative price (placeholder)</p>
              <table className="mt-2 w-full text-sm">
                <tbody>
                  {([['Base shell', BASE_PRICE], ['Wall panels', pricing.walls], ['Roof', pricing.roof], ['Windows', pricing.windows]] as const).map(([l, v]) => (
                    <tr key={l} className="border-b border-[#E3EBE8]"><td className="py-1.5">{l}</td><td className="py-1.5 text-right">{money(v)}</td></tr>
                  ))}
                  <tr><td className="pt-2 text-lg font-bold">Total</td><td className="pt-2 text-right text-lg font-bold">{money(pricing.total)}</td></tr>
                </tbody>
              </table>
            </div>
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#55716A]">Production complexity: {COMPLEXITY[sel.wp]}</p>
              <p className="mt-3 text-xs font-bold uppercase tracking-[0.14em] text-[#55716A]">Rules check (demo)</p>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
                {checks.map((c) => <li key={c.text} className={c.warn ? 'text-[#A65A00]' : ''}>{c.text}</li>)}
              </ul>
            </div>
          </section>
        </div>
        <p className="mt-4 text-xs text-[#71847E]">Concept prototype. Prices, complexity ratings and rules are illustrative placeholders, not quotes or engineering approvals. Patterns are drawn flat and do not follow the walls&apos; perspective.</p>
      </div>
      {pickerOpen && <WallPanelPicker onClose={() => setPickerOpen(false)} onSelect={(p) => { applyPanel(p); setPickerOpen(false) }} />}
    </main>
  )
}
