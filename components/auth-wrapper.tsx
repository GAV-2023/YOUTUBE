"use client"

import { useState } from "react"
import { Loader2 } from "lucide-react"

import { useAuth } from "@/contexts/auth-context"
import { AuthForm } from "@/components/auth-form"
import { RegisterForm } from "@/components/register-form"

type AuthMode = "login" | "register"

interface AuthWrapperProps {
  children: React.ReactNode
}

export function AuthWrapper({ children }: AuthWrapperProps) {
  const { user, loading } = useAuth()
  const [authMode, setAuthMode] = useState<AuthMode>("login")

  // Показываем индикатор загрузки пока проверяется состояние аутентификации
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <Loader2 className="w-8 h-8 animate-spin mx-auto mb-4" />
          <p className="text-muted-foreground">Проверка авторизации...</p>
        </div>
      </div>
    )
  }

  // Показываем форму аутентификации, если пользователь не авторизован
  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center px-4 py-12">
        <div className="w-full max-w-md">
          {authMode === "login" ? (
            <AuthForm onSwitchToRegister={() => setAuthMode("register")} />
          ) : (
            <RegisterForm onSwitchToLogin={() => setAuthMode("login")} />
          )}
        </div>
      </div>
    )
  }

  // Показываем основной контент для авторизованных пользователей
  return <>{children}</>
}
