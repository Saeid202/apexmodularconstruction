import type { CartItemRow } from '@/app/actions/cart'
import { customizationsKey } from '@/lib/cart/canonicalJson'
import { getSizePrice, isSizeVariantCode, parseSizeOptions, SIZE_OPTIONS_KEY } from '@/lib/product/size-options'
import type { CartItem } from '@/lib/stores/cartStore'
import { calculateTax, type CanadianProvince } from '@/lib/tax/calculator'

export function validateSizeCheckout(
  rows: CartItemRow[],
  items: CartItem[],
  province: CanadianProvince,
  amountCents: number
): string | null {
  const hasSizeOptions = items.some((item) => isSizeVariantCode(item.variantCode)) || rows.some((row) =>
    isSizeVariantCode(row.variant_code) || Boolean(row.products?.specifications?.[SIZE_OPTIONS_KEY])
  )
  if (!hasSizeOptions) return null

  if (rows.length !== items.length || items.length === 0) {
    return 'Your cart changed. Return to your cart and refresh.'
  }

  for (const row of rows) {
    const item = items.find((candidate) =>
      candidate.productId === row.product_id &&
      (candidate.variantCode ?? '') === (row.variant_code ?? '') &&
      (candidate.configurationId ?? '') === (row.configuration_id ?? '') &&
      customizationsKey(candidate.customizations) === customizationsKey(row.customizations)
    )
    if (!item || item.quantity !== row.quantity || !row.products) {
      return 'Your cart changed. Return to your cart and refresh.'
    }
    if (!row.configuration_id && (isSizeVariantCode(row.variant_code) || row.products.specifications?.[SIZE_OPTIONS_KEY])) {
      const options = parseSizeOptions(row.products.specifications?.[SIZE_OPTIONS_KEY])
      const sizePrice = getSizePrice(row.products.price, options, row.variant_code)
      const modifier = Object.values(row.customizations ?? {})
        .reduce((sum, customization) => sum + customization.priceModifier, 0)
      if (sizePrice === undefined || Math.round((sizePrice + modifier) * 100) !== Math.round(item.productPrice * 100)) {
        return 'A size or its price changed. Return to your cart and refresh.'
      }
    }
  }
  const subtotal = Math.round(items.reduce((sum, item) => sum + item.productPrice * item.quantity, 0) * 100) / 100
  if (Math.round(calculateTax(subtotal, province).total * 100) !== amountCents) {
    return 'Your cart total changed. Return to your cart and refresh.'
  }
  return null
}
