import { createClient } from '@supabase/supabase-js'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: true,
    storage: typeof window !== 'undefined' ? window.localStorage : undefined,
  }
})

// Типы для наших кастомных таблиц
export interface UserFreeAttempts {
  id: string
  user_id: string
  attempts_remaining: number
  created_at: string
  updated_at: string
}

export interface AuthAttemptLog {
  id: string
  user_email: string | null
  action: 'login' | 'register' | 'failed_login'
  ip_address: string | null
  user_agent: string | null
  success: boolean
  created_at: string
}
