import { toast } from 'sonner'

export const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:8080/api/v1'
).replace(/\/$/, '')

export const authApi = {
  googleLogin: `${API_BASE_URL}/auth/google/login`,
  googleCallback: `${API_BASE_URL}/auth/google/callback`,
  me: `${API_BASE_URL}/auth/google/me`,
  logout: `${API_BASE_URL}/auth/google/logout`,
  refresh: `${API_BASE_URL}/auth/refresh`,
} as const

export class ApiClientError extends Error {
  status: number

  constructor(message: string, status: number) {
    super(message)
    this.name = 'ApiClientError'
    this.status = status
  }
}

export type ApiFetchOptions = RequestInit & {
  skipAuthRefresh?: boolean
}

async function readErrorMessage(response: Response): Promise<string> {
  try {
    const raw = await response.clone().text()
    if (!raw) return ''
    try {
      const parsed = JSON.parse(raw) as { error?: unknown; message?: unknown }
      if (typeof parsed?.error === 'string') return parsed.error
      if (typeof parsed?.message === 'string') return parsed.message
    } catch {
      return raw
    }
    return raw
  } catch {
    return ''
  }
}

function redirectToGoogleLogin() {
  window.location.assign(authApi.googleLogin)
}

function redirectToLogin() {
  if (window.location.pathname !== '/') {
    window.location.assign('/')
  }
}

type RefreshOutcome = 'ok' | 'unauthorized' | 'error'

let refreshPromise: Promise<RefreshOutcome> | null = null

function refreshAccessToken(): Promise<RefreshOutcome> {
  if (refreshPromise) return refreshPromise

  refreshPromise = (async (): Promise<RefreshOutcome> => {
    try {
      const response = await fetch(authApi.refresh, {
        method: 'POST',
        credentials: 'include',
        headers: { Accept: 'application/json' },
      })

      if (response.status === 204) return 'ok'
      if (response.status === 401) return 'unauthorized'

      return 'error'
    } catch {
      return 'error'
    } finally {
      refreshPromise = null
    }
  })()

  return refreshPromise
}

async function handleUnauthorized(
  originalUrl: string,
  init: RequestInit,
  response: Response,
): Promise<Response> {
  const message = (await readErrorMessage(response)).trim()

  // The two 401 cases are split by the error message text, because the backend
  // uses the same status code for a revoked Google connection and an expired access token.
  if (message === 'Google authorization expired, please login again') {
    redirectToGoogleLogin()
    throw new ApiClientError(message, 401)
  }

  const refreshFailed = [
    'Refresh token is missing',
    'Invalid refresh token',
    'Refresh token expired',
  ]
  if (refreshFailed.includes(message)) {
    redirectToLogin()
    throw new ApiClientError('Your session has expired. Please sign in again.', 401)
  }

  const outcome = await refreshAccessToken()

  if (outcome === 'unauthorized') {
    redirectToLogin()
    throw new ApiClientError('Your session has expired. Please sign in again.', 401)
  }

  if (outcome === 'error') {
    const error = new ApiClientError(
      'Unable to refresh your session. Please try again later.',
      401,
    )
    toast.error(error.message)
    throw error
  }

  const retry = await fetch(originalUrl, { ...init, credentials: 'include' })

  if (retry.status === 401) {
    redirectToLogin()
    throw new ApiClientError('Your session has expired. Please sign in again.', 401)
  }

  return retry
}

export async function apiFetch(url: string, options: ApiFetchOptions = {}): Promise<Response> {
  const { skipAuthRefresh, ...init } = options
  const requestInit: RequestInit = { ...init, credentials: 'include' }

  const response = await fetch(url, requestInit)

  const isRefreshEndpoint = url === authApi.refresh || url.endsWith('/auth/refresh')
  if (response.status !== 401 || skipAuthRefresh || isRefreshEndpoint) return response

  return handleUnauthorized(url, requestInit, response)
}
