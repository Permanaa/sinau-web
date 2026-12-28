import { API_BASE_URL, apiFetch } from '@/lib/api/client'
import { errorMessageOf, type ApiErrorResult } from '@/lib/api/api-error'

export const quizApi = {
  generate: `${API_BASE_URL}/quiz/generate`,
} as const

export const MIN_QUIZ_COUNT = 1
export const MAX_QUIZ_COUNT = 30
export const DEFAULT_QUIZ_COUNT = 10

export type QuizQuestion = {
  question: string
  options: string[]
  answer: string
  explanation: string
}

export type GenerateQuizResult = {
  ok: boolean
  status: number
  statusText: string
  body: unknown
  rawBody: string
  summary_id: number | null
  provider: string | null
  questions: QuizQuestion[]
  warnings: string[]
}

function asRecord(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === 'object' ? (value as Record<string, unknown>) : {}
}

function asString(value: unknown): string {
  return typeof value === 'string' ? value : ''
}

function asStringList(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === 'string' && item.length > 0)
    : []
}

function parseQuestion(value: unknown): QuizQuestion | null {
  const raw = asRecord(value)
  const question = asString(raw.question)
  const options = asStringList(raw.options)
  const answer = asString(raw.answer)

  if (!question || options.length < 2 || !options.includes(answer)) return null

  return {
    question,
    options,
    answer,
    explanation: asString(raw.explanation),
  }
}

async function readResponseBody(
  response: Response,
): Promise<{ body: unknown; rawBody: string }> {
  const rawBody = await response.text()

  if (!rawBody) return { body: null, rawBody }

  try {
    return { body: JSON.parse(rawBody), rawBody }
  } catch {
    return { body: rawBody, rawBody }
  }
}

export async function generateQuiz(
  summaryId: number,
  count = DEFAULT_QUIZ_COUNT,
  signal?: AbortSignal,
): Promise<GenerateQuizResult> {
  const response = await apiFetch(quizApi.generate, {
    method: 'POST',
    headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
    body: JSON.stringify({ summary_id: summaryId, count }),
    signal,
  })

  const { body, rawBody } = await readResponseBody(response)
  const root = asRecord(body)
  const rawQuestions = Array.isArray(root.questions) ? root.questions : []

  const questions = rawQuestions
    .map(parseQuestion)
    .filter((question): question is QuizQuestion => question !== null)

  return {
    ok: response.ok,
    status: response.status,
    statusText: response.statusText,
    body,
    rawBody,
    summary_id: typeof root.summary_id === 'number' ? root.summary_id : null,
    provider: asString(root.provider) || null,
    questions,
    warnings: asStringList(root.warnings),
  }
}

export function errorMessageOfQuiz(result: ApiErrorResult) {
  return errorMessageOf(result)
}
