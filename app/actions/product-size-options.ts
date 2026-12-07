'use server'

import { revalidatePath } from 'next/cache'
import { createServerClient } from '@/lib/supabase/server'
import { parseSizeOptions, replaceSizeOption, SIZE_OPTIONS_KEY, type HouseSizeOption } from '@/lib/product/size-options'

export async function saveProductSizeOption(
  productId: string,
  option: HouseSizeOption
): Promise<{ error: string | null }> {
  try {
    const supabase = await createServerClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return { error: 'Not authenticated.' }

    const { data: product, error: productError } = await supabase
      .from('products')
      .select('seller_id, specifications')
      .eq('id', productId)
      .single()

    if (productError || !product) return { error: 'Product not found.' }
    if (product.seller_id !== user.id) return { error: 'You do not have permission to edit this product.' }

    const validatedOption = parseSizeOptions(JSON.stringify([option]))[0]
    const productSpecifications = (product.specifications ?? {}) as Record<string, unknown>
    const options = parseSizeOptions(productSpecifications[SIZE_OPTIONS_KEY])
    const specifications = {
      ...productSpecifications,
      [SIZE_OPTIONS_KEY]: JSON.stringify(replaceSizeOption(options, validatedOption)),
    }

    const { error: updateError } = await supabase
      .from('products')
      .update({ specifications, updated_at: new Date().toISOString() })
      .eq('id', productId)
      .eq('seller_id', user.id)

    if (updateError) return { error: updateError.message }

    revalidatePath(`/seller/products/${productId}/edit`)
    revalidatePath('/seller/products')
    return { error: null }
  } catch (error) {
    console.error('Error saving product size option:', error)
    return { error: error instanceof Error ? error.message : 'Failed to save size option.' }
  }
}
