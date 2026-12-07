import { z } from 'zod'

export const SIZE_OPTIONS_KEY = '_size_options'
export const HOUSE_SIZES = ['10ft', '20ft', '30ft', '40ft'] as const
export const DEFAULT_HOUSE_SIZE = '20ft' as const
export const MAX_SIZE_IMAGES = 20

const sizeOptionSchema = z.object({
  size: z.enum(HOUSE_SIZES),
  price: z.number().finite().positive().refine(
    (price) => Math.abs(price * 100 - Math.round(price * 100)) < 0.000001,
    'Price must have at most two decimal places.'
  ),
  length: z.number().finite().positive(),
  width: z.number().finite().positive(),
  height: z.number().finite().positive(),
  title: z.string().trim().max(150).optional(),
  images: z.array(z.string().url()).min(1).max(MAX_SIZE_IMAGES),
  specifications: z.record(z.string(), z.string()).optional(),
})

const sizeOptionsSchema = z.array(sizeOptionSchema).superRefine((options, context) => {
  if (new Set(options.map((option) => option.size)).size !== options.length) {
    context.addIssue({ code: 'custom', message: 'Each size can only be added once.' })
  }
})

export type HouseSizeOption = z.infer<typeof sizeOptionSchema>
export type HouseSize = HouseSizeOption['size']

const SHARED_PRODUCT_SPEC_KEYS = new Set([
  'Beds',
  'Baths',
  'Area',
  'Building Type',
  'Frame Material',
  'Glass Type',
  'Opening Style',
  'Dimensions',
  'Hardware',
  '_subtitle',
  '_highlights',
  '_why_choose',
  'ar_glb_url',
  'ar_usdz_url',
  'sketchfab_embed_url',
])

export function sizeVariantCode(size: HouseSize): string {
  return `House size: ${size}`
}

export function getSizeSpecifications(
  productSpecifications: Record<string, string>,
  options: HouseSizeOption[],
  selectedSize: HouseSize | null
): Record<string, string> {
  if (!selectedSize) return productSpecifications

  const sharedSpecifications = Object.fromEntries(
    Object.entries(productSpecifications).filter(([key]) => SHARED_PRODUCT_SPEC_KEYS.has(key))
  )
  const baseSpecifications = selectedSize === DEFAULT_HOUSE_SIZE
    ? productSpecifications
    : sharedSpecifications
  const optionSpecifications = options.find((option) => option.size === selectedSize)?.specifications ?? {}

  return { ...baseSpecifications, ...optionSpecifications }
}

export function isSizeVariantCode(code: string | null | undefined): boolean {
  return HOUSE_SIZES.some((size) => sizeVariantCode(size) === code)
}

export function getSizePrice(price: number, options: HouseSizeOption[], code: string | null | undefined): number | undefined {
  const option = options.find((item) => sizeVariantCode(item.size) === code)
  if (option) return option.price
  if (options.length > 0 && code === sizeVariantCode(DEFAULT_HOUSE_SIZE)) return price
  return undefined
}

export function getStartingPrice(price: number, options: HouseSizeOption[]): number {
  if (options.length === 0) return price
  const defaultPrice = options.find((option) => option.size === DEFAULT_HOUSE_SIZE)?.price ?? price
  return Math.min(defaultPrice, ...options.map((option) => option.price))
}

export function parseSizeOptions(value: unknown): HouseSizeOption[] {
  if (value == null || value === '') return []
  if (typeof value !== 'string') throw new Error('Invalid size options.')
  let parsed: unknown
  try {
    parsed = JSON.parse(value)
  } catch {
    throw new Error('Invalid size options.')
  }
  const result = sizeOptionsSchema.safeParse(parsed)
  if (!result.success) throw new Error('Invalid size options.')
  return result.data
}

export function replaceSizeOption(
  options: HouseSizeOption[],
  option: HouseSizeOption
): HouseSizeOption[] {
  const [validatedOption] = parseSizeOptions(JSON.stringify([option]))
  return [...options.filter(({ size }) => size !== validatedOption.size), validatedOption]
    .sort((a, b) => HOUSE_SIZES.indexOf(a.size) - HOUSE_SIZES.indexOf(b.size))
}
