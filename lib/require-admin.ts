import { createServerClient } from '@/lib/supabase/server'

export async function isCurrentUserAdmin(): Promise<boolean> {
  const supabase = await createServerClient()
  if (!supabase) return false
  const { data: { user }, error: userError } = await supabase.auth.getUser()
  if (userError || !user) return false
  const { data: profile, error } = await supabase.from('profiles').select('role').eq('id', user.id).single()
  if (error) {
    console.error('Unable to verify admin role:', error)
    return false
  }
  return profile?.role === 'admin'
}
