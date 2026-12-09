import { useCallback, useEffect, useMemo, useState } from 'react'
import type * as React from 'react'
import { fetchCurrentUser, fetchSignOut, startGoogleSignIn, type AuthUser } from '@/lib/api/auth'
import { AuthContext, type AuthContextValue, type AuthStatus } from '@/lib/auth-context'

function errorMessage(cause: unknown) {
  return cause instanceof Error ? cause.message : 'Unable to reach the auth service.'
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null)
  const [status, setStatus] = useState<AuthStatus>('loading')
  const [error, setError] = useState<string | null>(null)

  const applySession = useCallback((nextUser: AuthUser | null, nextError: string | null = null) => {
    setUser(nextUser)
    setStatus(nextUser ? 'authenticated' : 'anonymous')
    setError(nextError)
  }, [])

  useEffect(() => {
    const controller = new AbortController()

    fetchCurrentUser(controller.signal)
      .then((currentUser) => {
        if (!controller.signal.aborted) applySession(currentUser)
      })
      .catch((cause: unknown) => {
        if (!controller.signal.aborted) applySession(null, errorMessage(cause))
      })

    return () => controller.abort()
  }, [applySession])

  const refresh = useCallback(async () => {
    setStatus('loading')
    try {
      const currentUser = await fetchCurrentUser()
      applySession(currentUser)
      return currentUser
    } catch (cause) {
      applySession(null, errorMessage(cause))
      return null
    }
  }, [applySession])

  const signOut = useCallback(() => {
    try {
      fetchSignOut()
    } finally {
      applySession(null)
    }
  }, [applySession])

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      status,
      error,
      signInWithGoogle: startGoogleSignIn,
      refresh,
      signOut,
    }),
    [user, status, error, refresh, signOut],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
