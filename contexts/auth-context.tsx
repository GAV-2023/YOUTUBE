"use client"

import type { User } from '@supabase/supabase-js'
import type React from 'react'
import { createContext, useContext, useEffect, useState } from 'react'

import { supabase, type UserFreeAttempts } from '@/lib/supabase'

export interface AuthContextType {
  user: User | null
  userAttempts: UserFreeAttempts | null
  loading: boolean
  signUp: (email: string, password: string, firstName: string, lastName: string) => Promise<{ error?: any }>
  signIn: (email: string, password: string) => Promise<{ error?: any }>
  signOut: () => Promise<{ error?: any }>
  refreshUserAttempts: () => Promise<void>
  logAuthAttempt: (action: 'login' | 'register' | 'failed_login', success: boolean) => Promise<void>
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [userAttempts, setUserAttempts] = useState<UserFreeAttempts | null>(null)
  const [loading, setLoading] = useState(true)

  // Загрузка сессии при монтировании компонента
  useEffect(() => {
    const getSession = async () => {
      try {
        const { data: { session }, error } = await supabase.auth.getSession()
        if (error) {
          console.error('Error getting session:', error)
        } else {
          setUser(session?.user ?? null)
          if (session?.user) {
            await loadUserAttempts(session.user.id)
          }
        }
      } catch (error) {
        console.error('Error in getSession:', error)
      } finally {
        setLoading(false)
      }
    }

    getSession()

    // Подписка на изменения состояния аутентификации
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (event, session) => {
        console.log('Auth state changed:', event, session?.user?.id)

        setUser(session?.user ?? null)

        if (session?.user) {
          await loadUserAttempts(session.user.id)
        } else {
          setUserAttempts(null)
        }

        setLoading(false)
      }
    )

    return () => subscription.unsubscribe()
  }, [])

  // Загрузка информации о попытках пользователя через API
  const loadUserAttempts = async (userId: string) => {
    try {
      console.log('Loading attempts for user:', userId)

      // Получаем сессию для JWT токена
      const { data: { session }, error: sessionError } = await supabase.auth.getSession()
      if (sessionError || !session) {
        console.log('No session for loading attempts')
        setUserAttempts(null)
        return
      }

      const response = await fetch('/api/user-attempts', {
        headers: {
          'Authorization': `Bearer ${session.access_token}`,
        },
      })

      if (response.ok) {
        const data = await response.json()
        console.log('User attempts loaded:', data)
        setUserAttempts({ id: userId, user_id: userId, attempts_remaining: data.attemptsRemaining, created_at: new Date().toISOString(), updated_at: new Date().toISOString() })
      } else {
        const errorData = await response.json()
        console.error('Error loading attempts via API:', errorData)
        setUserAttempts(null)
      }
    } catch (error) {
      console.error('Error in loadUserAttempts:', error)
      setUserAttempts(null)
    }
  }

  // Регистрация нового пользователя
  const signUp = async (email: string, password: string, firstName: string, lastName: string) => {
    try {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: {
            first_name: firstName,
            last_name: lastName,
            name: `${firstName} ${lastName}`
          }
        }
      })

      if (error) {
        await logAuthAttempt('register', false)
        return { error }
      }

      await logAuthAttempt('register', true)
      return { data }
    } catch (error) {
      await logAuthAttempt('register', false)
      return { error }
    }
  }

  // Вход пользователя
  const signIn = async (email: string, password: string) => {
    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password
      })

      if (error) {
        await logAuthAttempt('login', false)
        return { error }
      }

      await logAuthAttempt('login', true)
      return { data }
    } catch (error) {
      await logAuthAttempt('login', false)
      return { error }
    }
  }

  // Выход пользователя
  const signOut = async () => {
    try {
      console.log('Signing out...')
      const { error } = await supabase.auth.signOut()
      if (error) {
        console.error('Sign out error:', error)
        return { error }
      }
      console.log('Sign out successful')
      // Очистка локального состояния немедленно
      setUser(null)
      setUserAttempts(null)
      return {}
    } catch (error) {
      console.error('Sign out catch error:', error)
      return { error }
    }
  }

  // Обновление информации о попытках пользователя
  const refreshUserAttempts = async () => {
    if (user) {
      await loadUserAttempts(user.id)
    }
  }

  // Логирование попыток аутентификации
  const logAuthAttempt = async (action: 'login' | 'register' | 'failed_login', success: boolean) => {
    try {
      await supabase.from('auth_attempts_log').insert({
        user_email: user?.email || null,
        action,
        ip_address: null, // Для простоты, можно реализовать получение IP на сервере
        user_agent: typeof window !== 'undefined' ? window.navigator.userAgent : null,
        success
      })
    } catch (error) {
      console.error('Error logging auth attempt:', error)
    }
  }

  const value = {
    user,
    userAttempts,
    loading,
    signUp,
    signIn,
    signOut,
    refreshUserAttempts,
    logAuthAttempt
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return context
}
