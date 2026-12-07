'use server'

import { createServerClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'

export interface ImportDraftInput {
  id: string
  name: string
  description: string
  price: number
  category_slug: string
  specifications: Record<string, string>
}

const DEFAULT_STOCK_QUANTITY = 10

async function uniqueSlug(supabase: Awaited<ReturnType<typeof createServerClient>>, name: string) {
  const base = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'product'
  let slug = base
  for (let i = 0; i < 5; i++) {
    const { data } = await supabase.from('products').select('id').eq('slug', slug).maybeSingle()
    if (!data) return slug
    slug = `${base}-${Math.random().toString(36).slice(2, 6)}`
  }
  return slug
}

/**
 * Saves the reviewed drafts and creates real listings. "draft" listings are created as
 * pending (hidden) products; both kinds can be edited afterwards like any other listing.
 */
export async function publishImportBatch(
  batchId: string,
  items: ImportDraftInput[],
  mode: 'draft' | 'publish'
): Promise<{ success: boolean; count?: number; error?: string }> {
  try {
    const supabase = await createServerClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return { success: false, error: 'Not authenticated' }
    if (user.user_metadata?.role !== 'seller') return { success: false, error: 'Not a seller account' }

    const { data: batch } = await supabase
      .from('ingestion_batches')
      .select('id, status')
      .eq('id', batchId)
      .eq('seller_id', user.id)
      .single()
    if (!batch) return { success: false, error: 'Import batch not found.' }
    if (batch.status === 'published') return { success: false, error: 'This batch was already published.' }

    const { data: drafts } = await supabase
      .from('product_drafts')
      .select('id, main_image_url')
      .eq('batch_id', batchId)
    const draftImages = new Map((drafts ?? []).map((draft) => [draft.id as string, draft.main_image_url as string | null]))
    const valid = items.filter((item) => draftImages.has(item.id))
    if (valid.length === 0) return { success: false, error: 'No products to publish.' }

    const { data: categories } = await supabase.from('categories').select('id, slug')
    const categoryIds = new Map((categories ?? []).map((category) => [category.slug as string, category.id as string]))

    for (const item of valid) {
      if (!item.name.trim()) return { success: false, error: 'Every product needs a name.' }
      if (!Number.isFinite(item.price) || item.price < 0) {
        return { success: false, error: `Enter a valid price for "${item.name}".` }
      }
      if (!categoryIds.has(item.category_slug)) {
        return { success: false, error: `Choose a category for "${item.name}".` }
      }
    }

    for (const item of valid) {
      await supabase.from('product_drafts').update({
        name: item.name,
        description: item.description,
        price: item.price,
        category_slug: item.category_slug,
        specifications: item.specifications,
      }).eq('id', item.id).eq('batch_id', batchId)
    }

    let created = 0
    for (const item of valid) {
      const { data: product, error } = await supabase
        .from('products')
        .insert({
          name: item.name.trim(),
          slug: await uniqueSlug(supabase, item.name),
          description: item.description,
          price: item.price,
          price_type: 'unit',
          stock_quantity: DEFAULT_STOCK_QUANTITY,
          category_id: categoryIds.get(item.category_slug),
          seller_id: user.id,
          specifications: item.specifications,
          require_order_request: false,
          show_stock: true,
          status: mode === 'draft' ? 'pending' : 'active',
          configurator_type: 'none',
          what_is_included: [],
          certificates_standards: [],
        })
        .select('id')
        .single()
      if (error || !product) {
        return {
          success: false,
          count: created,
          error: `"${item.name}" failed: ${error?.message ?? 'unknown error'}. ${created} product(s) were already created.`,
        }
      }
      created++

      const imageUrl = draftImages.get(item.id)
      if (imageUrl) {
        const { error: imageError } = await supabase.from('product_images').insert({
          product_id: product.id,
          url: imageUrl,
          alt_text: item.name,
          position: 0,
          variant_code: null,
          variant_price: null,
          is_master: true,
        })
        if (imageError) console.error('Import image insert error:', imageError.message)
      }
      await supabase.from('product_drafts').update({ status: 'published' }).eq('id', item.id)
    }

    await supabase.from('ingestion_batches').update({ status: 'published' }).eq('id', batchId)
    revalidatePath('/seller/products')
    return { success: true, count: created }
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : 'Publishing failed.' }
  }
}
