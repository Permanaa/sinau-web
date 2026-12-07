import { useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router'
import { AuthLoader } from '@/components/require-auth'
import { useAuth } from '@/lib/auth-context'

/**
 * Landing spot for the OAuth redirect. The backend's /auth/google/callback
 * establishes the session cookie and forwards the browser here, so we only
 * need to confirm the session via /auth/google/me before continuing.
 */
export function AuthCallbackPage() {
  const [searchParams] = useSearchParams()
  const { refresh } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [error, setError] = useState<string | null>(null)
  const started = useRef(false)

  const from = (location.state as { from?: string } | null)?.from

  useEffect(() => {
    if (started.current) return
    started.current = true

    // The backend can forward an OAuth error straight to the app.
    const authError = searchParams.get('error_description') ?? searchParams.get('error')

    async function finish() {
      try {
        if (authError) throw new Error(authError)

        const user = await refresh()
        if (!user) {
          throw new Error('We could not confirm your Google sign-in. Please try again.')
        }

        navigate(from ?? '/dashboard', { replace: true })
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : 'Sign-in failed.')
      }
    }

    void finish()
  }, [refresh, navigate, from, searchParams])

  if (error) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-3 px-4 py-12 text-center">
        <p className="text-sm font-medium text-foreground">We couldn’t sign you in</p>
        <p className="max-w-sm text-sm text-muted-foreground">{error}</p>
        <button
          type="button"
          onClick={() => navigate('/', { replace: true })}
          className="text-sm font-medium text-foreground underline decoration-foreground/30 underline-offset-4"
        >
          Back to sign in
        </button>
      </div>
    )
  }

  return <AuthLoader label="Signing you in…" />
}
