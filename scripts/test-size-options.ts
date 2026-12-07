import assert from 'node:assert/strict'
import { test } from 'node:test'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { AppRouterContext } from 'next/dist/shared/lib/app-router-context.shared-runtime'
import { ProductDetailClient } from '../app/products/[slug]/ProductDetailClient'
import { ProductInclusionsPanel } from '../components/ProductInclusionsPanel'
import { ProductCard } from '../components/products/ProductCard'
import { HouseSizeOptionsEditor, sizeOptionsToDrafts, uploadSizeOptions, validateSizeOptionDraft, type HouseSizeDraft } from '../components/seller/HouseSizeOptionsEditor'
import { toCartItem } from '../lib/cart/cartManager'
import { validateSizeCheckout } from '../lib/cart/validateSizeCheckout'
import type { CartItemRow } from '../app/actions/cart'
import { mockProducts } from '../lib/mock-data'
import { getSizeSpecifications, getStartingPrice, MAX_SIZE_IMAGES, parseSizeOptions, replaceSizeOption, SIZE_OPTIONS_KEY, sizeVariantCode, type HouseSizeOption } from '../lib/product/size-options'

const options: HouseSizeOption[] = [
  { size: '10ft', price: 12000, length: 3000, width: 2400, height: 2500, images: ['https://example.com/10a.jpg', 'https://example.com/10b.jpg'], specifications: { Insulation: '10ft insulation', _specification_text: '<p>10ft specification notes</p>' } },
  { size: '20ft', price: 18000, length: 6000, width: 2400, height: 2500, images: ['https://example.com/20.jpg'], specifications: { Insulation: '20ft insulation', _specification_text: '<p>20ft specification notes</p>', _specification_file_url: 'https://example.com/20ft-spec.pdf', _specification_file_name: '20ft-spec.pdf' } },
]
const specifications = {
  [SIZE_OPTIONS_KEY]: JSON.stringify(options),
  Material: 'Default 20ft material',
  _specification_text: '<p>Default 20ft specification notes</p>',
  Beds: '2',
}
const cartRow: CartItemRow = {
  id: 'cart', user_id: 'user', product_id: 'product', variant_code: sizeVariantCode('20ft'),
  variant_image_url: options[1].images[0], quantity: 1, configuration_id: null,
  customizations: { doors: { groupName: 'Doors', optionName: 'Extra', priceModifier: 100 } },
  created_at: '', updated_at: '',
  products: { id: 'product', name: 'House', price: 999, slug: 'house', stock_quantity: 1, specifications },
}

test('size options require distinct sizes, valid prices, dimensions and photos', () => {
  assert.deepEqual(parseSizeOptions(specifications[SIZE_OPTIONS_KEY]), options)
  assert.throws(() => parseSizeOptions(JSON.stringify([options[0], options[0]])))
  assert.throws(() => parseSizeOptions(JSON.stringify([{ ...options[0], images: [] }])))
  assert.throws(() => parseSizeOptions(JSON.stringify([{ ...options[0], images: Array(MAX_SIZE_IMAGES + 1).fill('https://example.com/a.jpg') }])))
  assert.throws(() => parseSizeOptions(JSON.stringify([{ ...options[0], price: 1.001 }])))
  assert.deepEqual(parseSizeOptions(undefined), [])
})

test('saving a size option replaces only that size and keeps size order', () => {
  const updated10ft = { ...options[0], price: 12500 }
  const saved = replaceSizeOption([options[0], options[1]], updated10ft)
  assert.deepEqual(saved.map(({ size }) => size), ['10ft', '20ft'])
  assert.equal(saved[0].price, 12500)
  assert.equal(saved[1], options[1])
})

test('size option drafts keep specifications attached to their size', () => {
  const drafts = sizeOptionsToDrafts(options)
  assert.deepEqual(drafts[0].specs, [{ key: 'Insulation', value: '10ft insulation' }])
  assert.equal(drafts[0].specificationText, '<p>10ft specification notes</p>')
  assert.equal(drafts[1].specs[0].value, '20ft insulation')
})

test('legacy product specifications are limited to the default 20ft size', () => {
  const defaultSizeSpecs = getSizeSpecifications(specifications, options, '20ft')
  const smallerSizeSpecs = getSizeSpecifications(specifications, options, '10ft')

  assert.equal(defaultSizeSpecs.Material, 'Default 20ft material')
  assert.equal(defaultSizeSpecs.Insulation, '20ft insulation')
  assert.equal(smallerSizeSpecs.Beds, '2')
  assert.equal(smallerSizeSpecs.Insulation, '10ft insulation')
  assert.equal(smallerSizeSpecs.Material, undefined)
  assert.equal(smallerSizeSpecs._specification_text, '<p>10ft specification notes</p>')
})

test('product page shows the initial size price and dimensions without treating photos as variants', () => {
  const product = { ...mockProducts[0], specifications, requireOrderRequest: false, price: 999 }
  const html = renderToStaticMarkup(React.createElement(
    AppRouterContext.Provider,
    { value: { back() {}, forward() {}, refresh() {}, push() {}, replace() {}, prefetch() {} } },
    React.createElement(ProductDetailClient, { product }),
  ))
  assert.match(html, /Choose a size/)
  assert.match(html, /10ft/)
  assert.match(html, /20ft/)
  assert.match(html, /aria-pressed="true"[^>]*>20ft<\/button>/)
  assert.match(html, /\$18,000\.00/)
  assert.match(html, /6000mm/)
  assert.match(html, /20\.jpg/)
  assert.match(html, /20ft insulation/)
  assert.doesNotMatch(html, /10ft insulation/)
  assert.doesNotMatch(html, />Floor Plans</)
})

test('selected size specifications render their own details and sheet', () => {
  const html = renderToStaticMarkup(React.createElement(ProductInclusionsPanel, {
    specifications: options[1].specifications,
  }))
  assert.match(html, /20ft specification notes/)
  assert.match(html, /20ft-spec\.pdf/)
  assert.doesNotMatch(html, /10ft specification notes/)
})

test('main product is the default 20ft when only additional sizes are configured', () => {
  const product = {
    ...mockProducts[0],
    specifications: { [SIZE_OPTIONS_KEY]: JSON.stringify([options[0]]), length: '5900mm', width: '2400mm', height: '2500mm' },
    images: [{ ...mockProducts[0].images[0], url: 'https://example.com/base.jpg', variantPrice: 1 }],
    requireOrderRequest: false,
    price: 18000,
  }
  const html = renderToStaticMarkup(React.createElement(
    AppRouterContext.Provider,
    { value: { back() {}, forward() {}, refresh() {}, push() {}, replace() {}, prefetch() {} } },
    React.createElement(ProductDetailClient, { product }),
  ))
  assert.match(html, /aria-pressed="true"[^>]*>20ft<\/button>/)
  assert.match(html, /aria-pressed="false"[^>]*>10ft<\/button>/)
  assert.match(html, /\$18,000\.00/)
  assert.match(html, /5900mm/)
  assert.match(html, /base\.jpg/)
  assert.equal(getStartingPrice(8000, [options[0]]), 8000)
})

test('seller validation rejects incomplete options before uploading', async () => {
  const draft: HouseSizeDraft = {
    size: '10ft', price: '12000', length: '3000', width: '2400', height: '2500',
    images: [], files: [], specs: [], specificationText: '', specificationFileUrl: null,
    specificationFileName: null, specificationFile: null,
  }
  await assert.rejects(uploadSizeOptions([draft], 'seller'), /at least one photo/)
  await assert.rejects(uploadSizeOptions([{ ...draft, images: Array(MAX_SIZE_IMAGES + 1).fill('https://example.com/a.jpg') }], 'seller'), /no more than 20 photos/)
  await assert.rejects(uploadSizeOptions([{ ...draft, price: '', images: ['https://example.com/a.jpg'] }], 'seller'), /positive price/)
  assert.throws(() => validateSizeOptionDraft({ ...draft, images: ['https://example.com/a.jpg'], price: '12000.001' }), /two decimal places/)
})

test('seller size editor previews saved photos and labels photo controls', () => {
  const draft: HouseSizeDraft = {
    size: '10ft', price: '12000', length: '3000', width: '2400', height: '2500',
    images: ['https://example.com/10a.jpg'], files: [], specs: [], specificationText: '',
    specificationFileUrl: null, specificationFileName: null, specificationFile: null,
  }
  const secondDraft = { ...draft, size: '20ft' as const, price: '18000', images: ['https://example.com/20.jpg'] }
  const html = renderToStaticMarkup(React.createElement(HouseSizeOptionsEditor, { options: [draft, secondDraft], onChange() {} }))
  assert.match(html, /<img[^>]*src="https:\/\/example\.com\/10a\.jpg"[^>]*alt="10ft saved photo 1"/)
  assert.match(html, /aria-label="Choose photos for 10ft"/)
  assert.match(html, /Scan 10ft photo with AI/)
  assert.match(html, /aria-label="Remove 10ft saved photo 1"/)
  assert.match(html, /role="tablist" aria-label="House size options"/)
  assert.match(html, /role="tab"[^>]*aria-selected="true"/)
  assert.equal((html.match(/role="tab"/g) ?? []).length, 2)
  assert.equal((html.match(/role="tabpanel"/g) ?? []).length, 1)
  assert.doesNotMatch(html, />20ft photos</)
  assert.match(html, />Save 10ft</)
  assert.match(html, />Saved</)
  assert.doesNotMatch(html, />WIDTH <span[^>]*>\(optional\)<\/span>/)
  assert.doesNotMatch(html, />LENGTH <span[^>]*>\(optional\)<\/span>/)
  assert.doesNotMatch(html, />HEIGHT <span[^>]*>\(optional\)<\/span>/)
  assert.doesNotMatch(html, />Thickness <span[^>]*>\(optional\)<\/span>/)
})

test('catalog uses size photos and starting price and requires choosing a size', () => {
  const product = { ...mockProducts[0], images: [], specifications, requireOrderRequest: false, price: 999 }
  const html = renderToStaticMarkup(React.createElement(ProductCard, { product }))
  assert.match(html, /10a\.jpg/)
  assert.match(html, /\$12,000/)
  assert.match(html, /Choose a size/)
  assert.doesNotMatch(html, />Add to Cart</)
})

test('authenticated cart restores the selected size price and rejects removed sizes', () => {
  assert.equal(toCartItem(cartRow)?.productPrice, 18100)
  const removed = toCartItem({ ...cartRow, products: { ...cartRow.products!, specifications: {} } })
  assert.ok(removed?.priceError)
  assert.equal(removed.productPrice, 0)
  const legacy = toCartItem({ ...cartRow, variant_code: null, products: { ...cartRow.products!, specifications: {} } })
  assert.equal(legacy?.productPrice, 999)
})

test('cart and checkout use the main product price for the implicit 20ft size', () => {
  const row = {
    ...cartRow,
    products: { ...cartRow.products!, price: 18000, specifications: { [SIZE_OPTIONS_KEY]: JSON.stringify([options[0]]) } },
  }
  const item = toCartItem(row)
  assert.equal(item?.productPrice, 18100)
  assert.equal(validateSizeCheckout([row], [item!], 'ON', 2045300), null)
  const updated = { ...row, products: { ...row.products, price: 19000 } }
  assert.match(validateSizeCheckout([updated], [item!], 'ON', 2045300) ?? '', /price changed/)
  assert.equal(toCartItem({ ...row, variant_code: sizeVariantCode('10ft') })?.productPrice, 12100)
})

test('checkout rejects stale sizes, prices, quantities and totals before payment', () => {
  const item = toCartItem(cartRow)
  assert.ok(item)
  assert.equal(validateSizeCheckout([cartRow], [item], 'ON', 2045300), null)
  assert.match(validateSizeCheckout([cartRow], [{ ...item, productPrice: 12000 }], 'ON', 2045300) ?? '', /price changed/)
  assert.match(validateSizeCheckout([cartRow], [{ ...item, quantity: 2 }], 'ON', 2045300) ?? '', /cart changed/)
  assert.match(validateSizeCheckout([cartRow], [item], 'ON', 1) ?? '', /total changed/)
  const removed = { ...cartRow, products: { ...cartRow.products!, specifications: {} } }
  assert.match(validateSizeCheckout([removed], [item], 'ON', 2045300) ?? '', /size or its price changed/)
  const legacy = { ...cartRow, variant_code: null, products: { ...cartRow.products!, specifications: {} } }
  assert.equal(validateSizeCheckout([legacy], [{ ...item, variantCode: null }], 'ON', 1), null)
})
