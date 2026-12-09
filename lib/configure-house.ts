type Swatch = { id: string; label: string; color: string | null; chip: string }

const sw = (id: string, label: string, color: string | null, chip?: string): Swatch => ({ id, label, color, chip: chip ?? color ?? '#999' })

export const WALL_COLORS = [sw('orig', 'Original red', null, '#a3322b'), sw('concrete', 'Concrete', '#a7a8a4'), sw('sand', 'Warm sand', '#cdbba0'), sw('white', 'Off-white', '#ecebe6'), sw('char', 'Charcoal', '#4b4e53'), sw('forest', 'Forest', '#3f5a47'), sw('navy', 'Navy', '#2f4561'), sw('terra', 'Terracotta', '#b4623f')]
export const ROOF_COLORS = [sw('orig', 'Original', null, '#3d4540'), sw('char', 'Charcoal', '#3a3d41'), sw('brown', 'Brown', '#5b4332'), sw('red', 'Barn red', '#8b2e27'), sw('slate', 'Slate blue', '#44566e'), sw('gray', 'Light gray', '#8d9196'), sw('copper', 'Patina copper', '#4f8a77')]
export const FRAME_COLORS = [sw('orig', 'Original cream', null, '#ece4cc'), sw('white', 'White', '#f4f3ee'), sw('black', 'Black', '#1f2124'), sw('char', 'Charcoal', '#3d4146'), sw('bronze', 'Bronze', '#5a4636'), sw('wood', 'Wood', '#8a5e3b')]
export const GLASS_COLORS = [sw('orig', 'Original', null, '#2f4a3c'), sw('blue', 'Blue', '#7fb0d8'), sw('bronze', 'Bronze', '#8a6a4a'), sw('smoke', 'Smoke', '#4a4f55'), sw('mirror', 'Mirror', '#b9c4cc'), sw('green', 'Green', '#5f8f78')]

export const WALL_PATTERNS = [['lap', 'Horizontal lap'], ['layers', 'Printed layers'], ['fluted', 'Fluted'], ['wave', 'Wave'], ['diamond', 'Diamond lattice'], ['board', 'Board & batten'], ['smooth', 'Smooth']] as const
export const ROOF_PROFILES = [['seam', 'Standing seam'], ['shingle', 'Shingle'], ['membrane', 'Smooth']] as const

export type Selection = { wc: string; wp: string; rc: string; rp: string; fc: string; gc: string }
export const DEFAULT_SELECTION: Selection = { wc: 'orig', wp: 'lap', rc: 'orig', rp: 'seam', fc: 'orig', gc: 'orig' }

// Placeholder prices (CAD) carried over from the prototype.
export const BASE_PRICE = 234000
const PRICES: Record<string, Record<string, number>> = {
  wp: { lap: 0, layers: 0, fluted: 4500, wave: 7500, diamond: 9800, board: 2500, smooth: -1500 },
  wc: { char: 1200, forest: 1200, navy: 1200, terra: 800 },
  rp: { seam: 6000, shingle: 0, membrane: 2000 },
  rc: { copper: 4000 },
  fc: { black: 1800, char: 1800, bronze: 2400, wood: 3200 },
  gc: { bronze: 1500, smoke: 1500, mirror: 3000, green: 1200 },
}
export const COMPLEXITY: Record<string, string> = { lap: 'Medium', layers: 'Low', fluted: 'Medium', wave: 'Medium', diamond: 'High', board: 'Medium', smooth: 'Low' }

const price = (s: Selection, k: keyof Selection) => PRICES[k]?.[s[k]] ?? 0

export function getPricing(s: Selection) {
  const walls = price(s, 'wp') + price(s, 'wc')
  const roof = price(s, 'rp') + price(s, 'rc')
  const windows = price(s, 'fc') + price(s, 'gc')
  return { walls, roof, windows, total: BASE_PRICE + walls + roof + windows }
}

export function getChecks(s: Selection): { warn: boolean; text: string }[] {
  const out: { warn: boolean; text: string }[] = []
  if (s.wp === 'diamond') out.push({ warn: true, text: 'Diamond lattice: engineering review of minimum wall section and print path required.' })
  if (s.wp === 'fluted' || s.wp === 'wave') out.push({ warn: true, text: 'Deep surface relief: confirm reinforcement cover and finishing method.' })
  if (s.gc === 'mirror') out.push({ warn: true, text: 'Reflective glass: check local glare and energy-code limits.' })
  if (['char', 'brown'].includes(s.rc) && ['char', 'forest', 'navy'].includes(s.wc)) out.push({ warn: true, text: 'Dark roof with dark walls: higher solar heat gain; verify in the energy model.' })
  if (!out.length) out.push({ warn: false, text: 'All current selections are inside the pre-approved envelope (demo rule set).' })
  return out
}

const hs = (x: number, y: number) => {
  let n = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263)) | 0
  n = Math.imul(n ^ (n >>> 13), 1274126177)
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295
}
const nz = (x: number, y: number, a: number) => (hs(x, y) - 0.5) * a

type PatternFn = (x: number, y: number) => number

export const WALL_FN: Record<string, PatternFn | undefined> = {
  lap: undefined,
  layers: (x, y) => 0.84 + 0.2 * Math.sin((Math.PI * (y % 7)) / 7) + nz(x, y, 0.05),
  fluted: (x, y) => 0.8 + 0.3 * (0.5 + 0.5 * Math.cos((6.2832 * x) / 12)) + nz(x, y, 0.04),
  wave: (x, y) => 0.82 + 0.24 * (0.5 + 0.5 * Math.cos((6.2832 * (y + 6 * Math.sin(x / 38))) / 9)) + nz(x, y, 0.04),
  diamond: (x, y) => 0.7 + 0.4 * Math.sqrt(Math.abs(Math.sin((Math.PI * (x + y)) / 24) * Math.sin((Math.PI * (x - y)) / 24))) + nz(x, y, 0.04),
  board: (x, y) => {
    const b = Math.floor(x / 34)
    return (x - b * 34 < 3 ? 0.68 : 0.96 + nz(b, 1, 0.1)) + nz(x, y, 0.03)
  },
  smooth: (x, y) => 1 + nz(x, y, 0.06),
}
export const ROOF_FN: Record<string, PatternFn | undefined> = {
  seam: undefined,
  shingle: (x, y) => {
    const r = Math.floor(y / 8)
    const o = (r % 2) * 9
    const c = Math.floor((x + o) / 18)
    return (y % 8 < 1.5 ? 0.7 : 1) * ((x + o) % 18 < 1.5 ? 0.8 : 1) * (0.92 + 0.16 * hs(c, r))
  },
  membrane: (x, y) => 1 + nz(x, y, 0.02),
}
export const WALL_THUMB_FALLBACK: PatternFn = (_x, y) => (y % 5 === 0 ? 0.78 : 1)
export const ROOF_THUMB_FALLBACK: PatternFn = (x) => (x % 8 === 0 ? 0.7 : 1)

export const IMAGE_SIZE = { w: 1100, h: 746 }
const REF = { w: 66.1, r: 70.2, t: 172.8 }

export type MaskData = { mW: Uint8Array; mR: Uint8Array; mT: Uint8Array; mG: Uint8Array; sW: Uint8Array; sR: Uint8Array; base: Uint8ClampedArray }
export type PanelTexture = { w: number; h: number; data: Uint8ClampedArray }

const hex = (s: string) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16))
const pick = (list: Swatch[], id: string) => {
  const c = list.find((a) => a.id === id)?.color
  return c ? hex(c) : null
}

export function renderHouse(m: MaskData, s: Selection, panel: PanelTexture | null = null): Uint8ClampedArray<ArrayBuffer> {
  const { w: W, h: H } = IMAGE_SIZE
  const N = W * H
  const B = m.base
  const o = new Uint8ClampedArray(B)
  const wc = pick(WALL_COLORS, s.wc)
  const rc = pick(ROOF_COLORS, s.rc)
  const fc = pick(FRAME_COLORS, s.fc)
  const gc = pick(GLASS_COLORS, s.gc)
  const wf = WALL_FN[s.wp]
  const rf = ROOF_FN[s.rp]
  const mir = s.gc === 'mirror'
  let R = 0, G = 0, Bl = 0
  const mix = (w: number, a: number, b: number, c: number) => {
    R += (a - R) * w
    G += (b - G) * w
    Bl += (c - Bl) * w
  }
  for (let i = 0, p = 0; i < N; i++, p += 4) {
    const a = m.mW[i], b = m.mR[i], t = m.mT[i], g = m.mG[i]
    if (!(a | b | t | g)) continue
    const x = i % W, y = (i / W) | 0
    const r0 = B[p], g0 = B[p + 1], b0 = B[p + 2]
    const L = Math.max(8, 0.299 * r0 + 0.587 * g0 + 0.114 * b0)
    R = r0; G = g0; Bl = b0
    if (a) {
      const Ls = Math.max(8, m.sW[i])
      let d = wf ? wf(x, y) : L / Ls
      d = Math.min(1.6, Math.max(0.55, d))
      if (panel) {
        const q = ((y % panel.h) * panel.w + (x % panel.w)) * 4
        const k = Ls / REF.w
        mix(a / 255, panel.data[q] * k, panel.data[q + 1] * k, panel.data[q + 2] * k)
      } else if (wc) { const k = (Ls / REF.w) * d; mix(a / 255, wc[0] * k, wc[1] * k, wc[2] * k) }
      else { const k = (Ls / L) * d; mix(a / 255, r0 * k, g0 * k, b0 * k) }
    }
    if (b) {
      const Ls = Math.max(8, m.sR[i])
      let d = rf ? rf(x, y) : L / Ls
      d = Math.min(1.6, Math.max(0.55, d))
      if (rc) { const k = (Ls / REF.r) * d; mix(b / 255, rc[0] * k, rc[1] * k, rc[2] * k) }
      else { const k = (Ls / L) * d; mix(b / 255, r0 * k, g0 * k, b0 * k) }
    }
    if (t && fc) { const k = L / REF.t; mix(t / 255, fc[0] * k, fc[1] * k, fc[2] * k) }
    if (g && s.gc !== 'orig' && gc) {
      if (mir) {
        const u = ((x + y) % 260) / 260
        const tr = 1 - Math.abs(2 * u - 1)
        mix((0.8 * g) / 255, 150 + 64 * tr, 166 + 58 * tr, 178 + 53 * tr)
      } else {
        const k = 0.55 + (0.9 * L) / 255
        mix((0.6 * g) / 255, gc[0] * k, gc[1] * k, gc[2] * k)
      }
    }
    o[p] = R; o[p + 1] = G; o[p + 2] = Bl
  }
  return o
}
