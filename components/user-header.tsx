"use client"

import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { LogOut, User } from "lucide-react"

import { useAuth } from "@/contexts/auth-context"

export function UserHeader() {
  const { user, userAttempts, signOut } = useAuth()

  if (!user) return null

  const displayName = user.user_metadata?.name ||
    `${user.user_metadata?.first_name || ''} ${user.user_metadata?.last_name || ''}`.trim() ||
    user.email

  const handleSignOut = async (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault()
    console.log('Sign out button clicked')
    try {
      const result = await signOut()
      console.log('Sign out result:', result)
      if (result.error) {
        console.error('Sign out failed:', result.error)
      }
    } catch (error) {
      console.error('Sign out error:', error)
    }
  }

  return (
    <div className="flex items-center gap-4">
      {/* Информация о пользователе */}
      <div className="flex items-center gap-3">
        <div className="flex items-center gap-2">
          <User className="w-4 h-4" />
          <div className="hidden md:block">
            <p className="font-medium text-sm">{displayName}</p>
            <p className="text-xs text-muted-foreground">{user.email}</p>
          </div>
        </div>

        {/* Информация о попытках */}
        {userAttempts && (
          <Badge variant="outline" className="text-xs">
            {userAttempts.attempts_remaining} бесплатных анализов
          </Badge>
        )}
      </div>

      {/* Кнопка выхода */}
      <Button
        variant="outline"
        size="sm"
        onClick={handleSignOut}
        className="gap-2"
      >
        <LogOut className="w-4 h-4" />
        <span className="hidden md:inline">Выйти из аккаунта</span>
        <span className="md:hidden">Выйти</span>
      </Button>
    </div>
  )
}
