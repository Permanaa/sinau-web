import { ApiClientError, apiFetch, authApi } from '@/lib/api/client'

export { authApi }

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
  let response: Response

  try {
    response = await apiFetch(authApi.me, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal,
    })
  } catch (cause) {
    if (cause instanceof ApiClientError && cause.status === 401) return null
    throw cause
  }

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
  const response = await apiFetch(authApi.logout, {
    method: 'POST',
    headers: { Accept: 'application/json' },
    signal,
    skipAuthRefresh: true,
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
