import { createServerClient } from '@/lib/supabase/server'

export async function getActiveSellerId(): Promise<string | null> {
  const supabase = await createServerClient()
  if (!supabase) {
    console.error('Unable to verify seller: Supabase is not configured')
    return null
  }

  const { data: { user }, error: userError } = await supabase.auth.getUser()
  if (userError || !user) return null

  const { data, error } = await supabase.from('sellers')
    .select('id, status')
    .eq('id', user.id)
    .maybeSingle()
  if (error) {
    console.error('Unable to verify seller:', error)
    return null
  }
  return data?.status === 'active' ? user.id : null
}
