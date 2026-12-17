export type ApiErrorResult = {
  status: number
  body: unknown
  rawBody: string
}

export function errorMessageOf(result: ApiErrorResult) {
  if (result.status >= 500) {
    return 'Unable to complete the request. Please try again later.'
  }

  const body = result.body as { message?: unknown; error?: unknown } | null
  const message =
    (typeof body?.message === 'string' && body.message) ||
    (typeof body?.error === 'string' && body.error) ||
    (typeof result.body === 'string' && result.body) ||
    result.rawBody

  return message ? `HTTP ${result.status}: ${message}` : `HTTP ${result.status}`
}
