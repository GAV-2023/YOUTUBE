import { SummarizerForm } from "@/components/summarizer-form"
import { AuthWrapper } from "@/components/auth-wrapper"
import { UserHeader } from "@/components/user-header"
import { AuthProvider } from "@/contexts/auth-context"
import { Sparkles } from "lucide-react"

export default function HomePage() {
  return (
    <AuthProvider>
      <AuthWrapper>
        <div className="min-h-screen flex flex-col">
          {/* Header */}
          <header className="border-b border-border/50 bg-background/80 backdrop-blur-sm sticky top-0 z-50">
            <div className="container mx-auto px-4 py-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sparkles className="w-6 h-6 text-primary" />
                <h1 className="text-xl font-semibold tracking-tight">YT-Summarizer</h1>
              </div>

              {/* User Header в правом верхнем углу */}
              <UserHeader />
            </div>
          </header>

          {/* Main Content */}
          <main className="flex-1 flex items-center justify-center px-4 py-12">
            <div className="w-full max-w-3xl space-y-8">
              <div className="text-center space-y-4">
                <h2 className="text-4xl md:text-5xl font-bold tracking-tight text-balance">
                  Получите суть любого YouTube-видео за секунды
                </h2>
                <p className="text-lg text-muted-foreground max-w-2xl mx-auto text-pretty">
                  Вставьте ссылку на видео, и наш AI создаст краткое содержание
                </p>
              </div>

              <SummarizerForm />
            </div>
          </main>

          {/* Footer */}
          <footer className="border-t border-border/50 py-6">
            <div className="container mx-auto px-4 text-center text-sm text-muted-foreground">
              <p>Powered by Vercel, RapidAPI & Google Gemini</p>
            </div>
          </footer>
        </div>
      </AuthWrapper>
    </AuthProvider>
  )
}
