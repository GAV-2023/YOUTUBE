"use client"

import type React from "react"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card } from "@/components/ui/card"
import { Youtube, Copy, CheckCheck, Loader2, LinkIcon, AlertCircle } from "lucide-react"
import ReactMarkdown from "react-markdown"

import { useAuth } from "@/contexts/auth-context"
import { supabase } from "@/lib/supabase"

export function SummarizerForm() {
  const [url, setUrl] = useState("")
  const [isLoading, setIsLoading] = useState(false)
  const [summary, setSummary] = useState("")
  const [error, setError] = useState("")
  const [copied, setCopied] = useState(false)

  const { user, refreshUserAttempts } = useAuth()

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!url.trim()) return

    setIsLoading(true)
    setError("")
    setSummary("")

    try {
      // Получаем текущую сессию для JWT токена
      const { data: { session }, error: sessionError } = await supabase.auth.getSession()
      if (sessionError || !session) {
        throw new Error('Необходимо авторизоваться для выполнения анализа')
      }

      const response = await fetch('/api/summarize', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({ videoUrl: url }),
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || 'Failed to summarize video')
      }

      setSummary(data.summary)

      // Обновляем информацию о попытках пользователя
      console.log('Refreshing user attempts after successful analysis')
      await refreshUserAttempts()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred')
    } finally {
      setIsLoading(false)
    }
  }

  const handleCopy = async () => {
    await navigator.clipboard.writeText(summary)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <div className="space-y-6">
      {/* Input Form */}
      <Card className="p-6 shadow-lg border-2">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="relative">
            <div className="absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground">
              <Youtube className="w-5 h-5" />
            </div>
            <Input
              type="url"
              placeholder="https://www.youtube.com/watch?v=..."
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              className="pl-12 h-14 text-base"
              disabled={isLoading}
              required
            />
          </div>

          <Button type="submit" size="lg" className="w-full h-14 text-base font-semibold" disabled={isLoading}>
            {isLoading ? (
              <>
                <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                Обработка...
              </>
            ) : (
              <>
                <LinkIcon className="w-5 h-5 mr-2" />
                Создать краткое содержание
              </>
            )}
          </Button>
        </form>
      </Card>

      {/* Error Block */}
      {error && !isLoading && (
        <Card className="p-6 shadow-lg border-2 border-destructive animate-in fade-in slide-in-from-bottom-4 duration-500">
          <div className="flex items-center gap-3 text-destructive">
            <AlertCircle className="w-5 h-5" />
            <p className="font-medium">Ошибка</p>
          </div>
          <p className="mt-2 text-sm text-destructive/80">{error}</p>
        </Card>
      )}

      {/* Result Block */}
      {summary && !isLoading && (
        <Card className="p-6 shadow-lg border-2 animate-in fade-in slide-in-from-bottom-4 duration-500">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-xl font-semibold">Краткое содержание</h3>
            <Button variant="outline" size="sm" onClick={handleCopy} className="gap-2 bg-transparent">
              {copied ? (
                <>
                  <CheckCheck className="w-4 h-4" />
                  Скопировано
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4" />
                  Копировать текст
                </>
              )}
            </Button>
          </div>

          <div className="prose prose-sm max-w-none dark:prose-invert">
            <div className="bg-muted/30 rounded-lg p-6 leading-relaxed">
              <ReactMarkdown>{summary}</ReactMarkdown>
            </div>
          </div>
        </Card>
      )}

      {/* Empty State */}
      {!summary && !isLoading && (
        <div className="text-center py-12 text-muted-foreground">
          <Youtube className="w-16 h-16 mx-auto mb-4 opacity-20" />
          <p className="text-lg">Вставьте ссылку на YouTube-видео для начала</p>
        </div>
      )}
    </div>
  )
}
