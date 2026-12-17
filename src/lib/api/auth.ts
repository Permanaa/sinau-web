const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:8080/api/v1'
).replace(/\/$/, '')

export const authApi = {
  googleLogin: `${API_BASE_URL}/auth/google/login`,
  googleCallback: `${API_BASE_URL}/auth/google/callback`,
  me: `${API_BASE_URL}/auth/google/me`,
  logout: `${API_BASE_URL}/auth/google/logout`,
} as const

export type AuthUser = {
  id: string | null
  name: string
  email: string
  avatarUrl: string | null
}

type Json = Record<string, unknown>

function asRecord(value: unknown): Json {
  return value !== null && typeof value === 'object' ? (value as Json) : {}
}

function asString(value: unknown): string | null {
  return typeof value === 'string' && value.length > 0 ? value : null
}

/**
 * Accepts either `{ user: {...} }` / `{ data: {...} }` or a bare user object
 * and maps common field names so the UI is not coupled to the backend shape.
 */
export function normalizeUser(payload: unknown): AuthUser | null {
  const root = asRecord(payload)
  const user = asRecord(root.user ?? root.data ?? payload)

  const email = asString(user.email) ?? ''
  const name =
    asString(user.name) ?? asString(user.fullName) ?? asString(user.full_name) ?? email.split('@')[0]

  if (!email && !name) return null

  return {
    id: asString(user.id) ?? asString(user.sub) ?? null,
    name,
    email,
    avatarUrl:
      asString(user.avatarUrl) ??
      asString(user.avatar_url) ??
      asString(user.picture) ??
      asString(user.image) ??
      null,
  }
}

export function startGoogleSignIn() {
  window.location.assign(authApi.googleLogin)
}

export async function fetchCurrentUser(signal?: AbortSignal): Promise<AuthUser | null> {
  const response = await fetch(authApi.me, {
    method: 'GET',
    credentials: 'include',
    headers: { Accept: 'application/json' },
    signal,
  })

  if (response.status === 401 || response.status === 403) return null

  if (!response.ok) {
    throw new Error(
      response.status >= 500
        ? 'Unable to load your account. Please try again later.'
        : `Unable to load your account (HTTP ${response.status}).`,
    )
  }

  return normalizeUser(await response.json())
}

export async function fetchSignOut(signal?: AbortSignal): Promise<null> {
  const response = await fetch(authApi.logout, {
    method: 'POST',
    credentials: 'include',
    headers: { Accept: 'application/json' },
    signal,
  })

  if (response.status === 401 || response.status === 403) return null

  if (!response.ok) {
    throw new Error(
      response.status >= 500
        ? 'Unable to load your account. Please try again later.'
        : `Unable to load your account (HTTP ${response.status}).`,
    )
  }

  return await response.json()
}
