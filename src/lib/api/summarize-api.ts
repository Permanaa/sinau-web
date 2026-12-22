import { API_BASE_URL, apiFetch } from '@/lib/api/client'

export const summarizeApi = {
  summarize: `${API_BASE_URL}/summarize`,
} as const

export const MAX_PDF_BYTES = 20 * 1024 * 1024

export type SummarySection = {
  heading: string
  summary: string
  key_points: string[]
}

export type SummaryTerm = {
  term: string
  definition: string
}

export type SummaryFormula = {
  name: string
  formula: string
  explanation: string
}

export type SummaryQuestion = {
  question: string
  answer: string
  type: 'multiple_choice' | 'open'
}

export type StudySummary = {
  title: string
  overview: string
  sections: SummarySection[]
  terms: SummaryTerm[]
  formulas: SummaryFormula[]
  questions: SummaryQuestion[]
  cheat_sheet: string[]
}

export type SummarizeResult = {
  ok: boolean
  status: number
  statusText: string
  body: unknown
  rawBody: string
  id: number | null
  cached: boolean
  provider: string | null
  title: string | null
  file_name: string | null
  page_count: number | null
  summary: StudySummary | null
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

function parseSections(value: unknown): SummarySection[] {
  if (!Array.isArray(value)) return []

  return value
    .map((item) => {
      const raw = asRecord(item)
      return {
        heading: asString(raw.heading),
        summary: asString(raw.summary),
        key_points: asStringList(raw.key_points),
      }
    })
    .filter((section) => section.heading || section.summary || section.key_points.length > 0)
}

function parseTerms(value: unknown): SummaryTerm[] {
  if (!Array.isArray(value)) return []

  return value
    .map((item) => {
      const raw = asRecord(item)
      return { term: asString(raw.term), definition: asString(raw.definition) }
    })
    .filter((term) => term.term || term.definition)
}

function parseFormulas(value: unknown): SummaryFormula[] {
  if (!Array.isArray(value)) return []

  return value
    .map((item) => {
      const raw = asRecord(item)
      return {
        name: asString(raw.name),
        formula: asString(raw.formula),
        explanation: asString(raw.explanation),
      }
    })
    .filter((formula) => formula.name || formula.formula || formula.explanation)
}

function parseQuestions(value: unknown): SummaryQuestion[] {
  if (!Array.isArray(value)) return []

  return value
    .map((item): SummaryQuestion => {
      const raw = asRecord(item)
      return {
        question: asString(raw.question),
        answer: asString(raw.answer),
        type: raw.type === 'multiple_choice' ? 'multiple_choice' : 'open',
      }
    })
    .filter((question) => question.question || question.answer)
}

function parseSummary(value: unknown): StudySummary | null {
  const raw = asRecord(value)
  if (Object.keys(raw).length === 0) return null

  return {
    title: asString(raw.title),
    overview: asString(raw.overview),
    sections: parseSections(raw.sections),
    terms: parseTerms(raw.terms),
    formulas: parseFormulas(raw.formulas),
    questions: parseQuestions(raw.questions),
    cheat_sheet: asStringList(raw.cheat_sheet),
  }
}

export function parseSummarizeResponse(
  payload: unknown,
  cache: { status: number; statusText: string; ok: boolean; rawBody: string },
): SummarizeResult {
  const root = asRecord(payload)
  const pageCount = typeof root.page_count === 'number' ? root.page_count : null
  const id = typeof root.id === 'number' ? root.id : null

  return {
    ok: cache.ok,
    status: cache.status,
    statusText: cache.statusText,
    body: payload,
    rawBody: cache.rawBody,
    id,
    cached: root.cached === true,
    provider: asString(root.provider) || null,
    title: asString(root.title) || null,
    file_name: asString(root.file_name) || null,
    page_count: pageCount,
    summary: parseSummary(root.summary),
    warnings: asStringList(root.warnings),
  }
}

export async function summarizePdf(
  file: File,
  signal?: AbortSignal,
): Promise<SummarizeResult> {
  const form = new FormData()
  form.append('file', file)

  const response = await apiFetch(summarizeApi.summarize, {
    method: 'POST',
    headers: { Accept: 'application/json' },
    body: form,
    signal,
  })

  const rawBody = await response.text()

  let body: unknown
  if (!rawBody) {
    body = null
  } else {
    try {
      body = JSON.parse(rawBody)
    } catch {
      body = rawBody
    }
  }

  return parseSummarizeResponse(body, {
    status: response.status,
    statusText: response.statusText,
    ok: response.ok,
    rawBody,
  })
}

export function errorMessageOfSummary(result: SummarizeResult) {
  const root = asRecord(result.body)
  const error = asString(root.error)
  if (error) return error
  return result.rawBody
}
