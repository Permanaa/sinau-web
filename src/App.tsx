import { Navigate, Route, Routes } from 'react-router'
import { AppShell } from '@/components/app-shell'
import { RedirectIfAuthenticated, RequireAuth } from '@/components/require-auth'
import { DashboardPage } from '@/pages/dashboard-page'
import { LoginPage } from '@/pages/login-page'
import { AuthCallbackPage } from '@/pages/auth-callback-page'
import SchedulePage from '@/pages/schedule-page'
import SummarizePage from '@/pages/summarize-page'
import FlashcardPage from '@/pages/flashcard-page'
import QuizPage from '@/pages/quiz-page'
import { Toaster } from '@/components/ui/sonner'

function App() {
  return (
    <>
      <AppShell>
        <Routes>
          <Route
            path="/"
            element={
              <RedirectIfAuthenticated>
                <LoginPage />
              </RedirectIfAuthenticated>
            }
          />
          <Route path="/auth/callback" element={<AuthCallbackPage />} />
          <Route
            path="/dashboard"
            element={
              <RequireAuth>
                <DashboardPage />
              </RequireAuth>
            }
          >
            <Route index element={<SchedulePage />} />
            <Route path="summarize" element={<SummarizePage />} />
            <Route path="flashcards" element={<FlashcardPage />} />
            <Route path="quiz" element={<QuizPage />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AppShell>
      <Toaster />
    </>
  )
}

export default App
