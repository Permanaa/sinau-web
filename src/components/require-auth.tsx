import type * as React from 'react'
import { Loader2 } from 'lucide-react'
import { Navigate, useLocation } from 'react-router'
import { useAuth } from '@/lib/auth-context'

export function AuthLoader({ label = 'Checking your session…' }: { label?: string }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex flex-1 flex-col items-center justify-center gap-3 px-4 py-12 text-sm text-muted-foreground"
    >
      <Loader2 className="size-6 animate-spin text-violet-600 dark:text-violet-300" aria-hidden="true" />
      <span>{label}</span>
    </div>
  )
}

/**
 * Blocks private screens until the session has been confirmed by the backend.
 * Unauthenticated visitors are sent back to the login screen, remembering
 * where they were headed.
 */
export function RequireAuth({ children }: { children: React.ReactNode }) {
  const { status } = useAuth()
  const location = useLocation()

  if (status === 'loading') {
    return <AuthLoader />
  }

  if (status !== 'authenticated') {
    return <Navigate to="/" replace state={{ from: location.pathname }} />
  }

  return <>{children}</>
}

/** Keeps signed-in users out of the login screen. */
export function RedirectIfAuthenticated({
  children,
  to = '/dashboard',
}: {
  children: React.ReactNode
  to?: string
}) {
  const { status } = useAuth()

  if (status === 'loading') {
    return <AuthLoader />
  }

  if (status === 'authenticated') {
    return <Navigate to={to} replace />
  }

  return <>{children}</>
}
