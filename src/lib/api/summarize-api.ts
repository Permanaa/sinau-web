import { API_BASE_URL, apiFetch } from '@/lib/api/client'
import { errorMessageOf } from '@/lib/api/api-error'

export const summarizeApi = {
  summarize: `${API_BASE_URL}/summarize`,
  list: `${API_BASE_URL}/summarize/list`,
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

export type SavedSummaryItem = {
  id: number
  provider: string | null
  title: string
  file_name: string
  page_count: number | null
  created_at: string
}

export type SummariesList = {
  limit: number
  offset: number
  count: number
  summaries: SavedSummaryItem[]
}

export type SummariesListResult = {
  ok: boolean
  status: number
  statusText: string
  body: unknown
  rawBody: string
  list: SummariesList
}

export type DeleteSummaryResult = {
  ok: boolean
  status: number
  statusText: string
  body: unknown
  rawBody: string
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

function parseSavedSummaryItem(value: unknown): SavedSummaryItem | null {
  const raw = asRecord(value)
  const id = typeof raw.id === 'number' ? raw.id : null
  if (id === null) return null

  return {
    id,
    provider: asString(raw.provider) || null,
    title: asString(raw.title),
    file_name: asString(raw.file_name),
    page_count: typeof raw.page_count === 'number' ? raw.page_count : null,
    created_at: asString(raw.created_at),
  }
}

export function parseSummariesListResponse(payload: unknown): SummariesList {
  const root = asRecord(payload)
  const summaries = Array.isArray(root.summaries)
    ? root.summaries
        .map(parseSavedSummaryItem)
        .filter((item): item is SavedSummaryItem => item !== null)
    : []

  return {
    limit: typeof root.limit === 'number' ? root.limit : summaries.length,
    offset: typeof root.offset === 'number' ? root.offset : 0,
    count: typeof root.count === 'number' ? root.count : summaries.length,
    summaries,
  }
}

function buildSummariesListUrl(limit: number, offset: number) {
  const url = new URL(summarizeApi.list)
  url.searchParams.set('limit', String(limit))
  url.searchParams.set('offset', String(offset))
  return url.toString()
}

export async function listSummaries(
  limit = 20,
  offset = 0,
  signal?: AbortSignal,
): Promise<SummariesListResult> {
  const response = await apiFetch(buildSummariesListUrl(limit, offset), {
    method: 'GET',
    headers: { Accept: 'application/json' },
    signal,
  })

  const { body, rawBody } = await readResponseBody(response)

  return {
    ok: response.ok,
    status: response.status,
    statusText: response.statusText,
    body,
    rawBody,
    list: parseSummariesListResponse(body),
  }
}

export async function deleteSummary(id: number): Promise<DeleteSummaryResult> {
  const response = await apiFetch(`${summarizeApi.summarize}/${encodeURIComponent(String(id))}`, {
    method: 'DELETE',
    headers: { Accept: 'application/json' },
  })

  const { body, rawBody } = await readResponseBody(response)

  return {
    ok: response.ok,
    status: response.status,
    statusText: response.statusText,
    body,
    rawBody,
  }
}

export async function getSummary(id: number, signal?: AbortSignal): Promise<SummarizeResult> {
  const response = await apiFetch(`${summarizeApi.summarize}/${encodeURIComponent(String(id))}`, {
    method: 'GET',
    headers: { Accept: 'application/json' },
    signal,
  })

  const { body, rawBody } = await readResponseBody(response)

  return parseSummarizeResponse(body, {
    status: response.status,
    statusText: response.statusText,
    ok: response.ok,
    rawBody,
  })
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

  const { body, rawBody } = await readResponseBody(response)

  return parseSummarizeResponse(body, {
    status: response.status,
    statusText: response.statusText,
    ok: response.ok,
    rawBody,
  })
}

export function errorMessageOfSummary(result: SummarizeResult) {
  return errorMessageOf(result)
}
