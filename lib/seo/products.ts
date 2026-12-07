import type { ProductWithRelations } from '@/types'
import { parseSizeOptions, SIZE_OPTIONS_KEY } from '@/lib/product/size-options'

export const SITE_ORIGIN = 'https://apexmodularconstruction.com'

export function getPlainSeoText(value: string) {
  return value
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;|&#160;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/\s+/g, ' ')
    .trim()
}

export function truncateSeoText(value: string, maxLength = 160) {
  if (value.length <= maxLength) return value
  const truncated = value.slice(0, maxLength - 1)
  const lastSpace = truncated.lastIndexOf(' ')
  return `${truncated.slice(0, lastSpace > 0 ? lastSpace : maxLength - 1).trimEnd()}…`
}

export function getProductSeoTitle(product: ProductWithRelations) {
  const categoryLabel = /pre.?fabricated|prefab/i.test(product.category.slug)
    ? 'Prefabricated Modular Building'
    : product.category.name
  const title = categoryLabel && categoryLabel !== 'Uncategorized'
    && !product.name.toLowerCase().includes(categoryLabel.toLowerCase())
    ? `${product.name} - ${categoryLabel}`
    : product.name

  return truncateSeoText(title, 75)
}

export function getProductSeoDescription(product: ProductWithRelations) {
  const description = product.description ? getPlainSeoText(product.description) : ''
  if (description) return truncateSeoText(description)

  const specifications = product.specifications ?? {}
  const formatCount = (value: string | undefined, singular: string, plural: string) => {
    if (!value) return null
    return `${value} ${Number(value) === 1 ? singular : plural}`
  }
  const facts = [
    formatCount(specifications.Beds, 'bedroom', 'bedrooms'),
    formatCount(specifications.Baths, 'bathroom', 'bathrooms'),
    specifications.Area ? `${specifications.Area} sq ft` : null,
  ].filter((fact): fact is string => Boolean(fact))

  const details = facts.length > 0 ? ` ${facts.join(', ')}.` : ''
  return truncateSeoText(
    `${product.name}.${details} Explore specifications, pricing, and order options from Apex Modular Construction.`
  )
}

export function getProductCanonicalUrl(slug: string) {
  return `${SITE_ORIGIN}/products/${encodeURIComponent(slug)}`
}

export function getProductJsonLd(product: ProductWithRelations, url: string) {
  const sizeOptions = parseSizeOptions(product.specifications?.[SIZE_OPTIONS_KEY])
  const productImages = product.images.map((image) => image.url).filter(Boolean)
  const images = productImages.length > 0 ? productImages : sizeOptions.flatMap((option) => option.images)
  const offerPrice = sizeOptions[0]?.price ?? product.price

  const schema: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.name,
    description: getProductSeoDescription(product),
    url,
    ...(product.category.name ? { category: product.category.name } : {}),
    ...(images.length > 0 ? { image: images } : {}),
  }

  if (
    !product.requireOrderRequest &&
    product.priceType === 'unit' &&
    Number.isFinite(offerPrice) &&
    offerPrice > 0
  ) {
    schema.offers = {
      '@type': 'Offer',
      url,
      priceCurrency: 'CAD',
      price: offerPrice.toFixed(2),
      availability: product.stockQuantity > 0
        ? 'https://schema.org/InStock'
        : 'https://schema.org/OutOfStock',
      itemCondition: 'https://schema.org/NewCondition',
    }
  }

  return schema
}

export function serializeJsonLd(value: unknown) {
  return JSON.stringify(value).replace(/</g, '\\u003c')
}
