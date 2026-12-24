import { API_BASE_URL, apiFetch } from '@/lib/api/client'
import { errorMessageOf, type ApiErrorResult } from '@/lib/api/api-error'

export const flashcardApi = {
  generate: `${API_BASE_URL}/flashcard/generate`,
  list: `${API_BASE_URL}/flashcard/list`,
  detail: `${API_BASE_URL}/flashcard`,
} as const

export const MIN_FLASHCARD_COUNT = 1
export const MAX_FLASHCARD_COUNT = 50
export const DEFAULT_FLASHCARD_COUNT = 10

export type Flashcard = {
  id: number
  front: string
  back: string
}

export type SavedFlashcardItem = {
  summary_id: number
  title: string
  file_name: string
  card_count: number
  created_at: string
}

export type FlashcardsList = {
  limit: number
  offset: number
  count: number
  flashcards: SavedFlashcardItem[]
}

export type FlashcardsListResult = {
  ok: boolean
  status: number
  statusText: string
  body: unknown
  rawBody: string
  list: FlashcardsList
}

export type FlashcardDetailCard = Flashcard & {
  created_at: string
}

export type FlashcardDetail = {
  summary_id: number
  title: string
  file_name: string
  card_count: number
  cards: FlashcardDetailCard[]
}

export type FlashcardDetailResult = {
  ok: boolean
  status: number
  statusText: string
  body: unknown
  rawBody: string
  detail: FlashcardDetail | null
}

export type DeleteFlashcardsResult = {
  ok: boolean
  status: number
  statusText: string
  body: unknown
  rawBody: string
  summary_id: number | null
  deleted: number
}

export type GenerateFlashcardsResult = {
  ok: boolean
  status: number
  statusText: string
  body: unknown
  rawBody: string
  summary_id: number | null
  provider: string | null
  cards: Flashcard[]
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

function parseCards(value: unknown): Flashcard[] {
  if (!Array.isArray(value)) return []

  return value
    .map((item): Flashcard | null => {
      const raw = asRecord(item)
      if (typeof raw.id !== 'number') return null
      return {
        id: raw.id,
        front: asString(raw.front),
        back: asString(raw.back),
      }
    })
    .filter((card): card is Flashcard => card !== null)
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

export async function generateFlashcards(
  summaryId: number,
  count = DEFAULT_FLASHCARD_COUNT,
  signal?: AbortSignal,
): Promise<GenerateFlashcardsResult> {
  const response = await apiFetch(flashcardApi.generate, {
    method: 'POST',
    headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
    body: JSON.stringify({ summary_id: summaryId, count }),
    signal,
  })

  const { body, rawBody } = await readResponseBody(response)
  const root = asRecord(body)

  return {
    ok: response.ok,
    status: response.status,
    statusText: response.statusText,
    body,
    rawBody,
    summary_id: typeof root.summary_id === 'number' ? root.summary_id : null,
    provider: asString(root.provider) || null,
    cards: parseCards(root.cards),
    warnings: asStringList(root.warnings),
  }
}

function parseSavedFlashcardItem(value: unknown): SavedFlashcardItem | null {
  const raw = asRecord(value)
  if (typeof raw.summary_id !== 'number') return null

  return {
    summary_id: raw.summary_id,
    title: asString(raw.title),
    file_name: asString(raw.file_name),
    card_count: typeof raw.card_count === 'number' ? raw.card_count : 0,
    created_at: asString(raw.created_at),
  }
}

function parseFlashcardsList(payload: unknown): FlashcardsList {
  const root = asRecord(payload)
  const flashcards = Array.isArray(root.flashcards)
    ? root.flashcards
        .map(parseSavedFlashcardItem)
        .filter((item): item is SavedFlashcardItem => item !== null)
    : []

  return {
    limit: typeof root.limit === 'number' ? root.limit : flashcards.length,
    offset: typeof root.offset === 'number' ? root.offset : 0,
    count: typeof root.count === 'number' ? root.count : flashcards.length,
    flashcards,
  }
}

function parseFlashcardDetail(payload: unknown): FlashcardDetail | null {
  const root = asRecord(payload)
  if (typeof root.summary_id !== 'number') return null

  const cards = Array.isArray(root.cards)
    ? root.cards
        .map((item): FlashcardDetailCard | null => {
          const raw = asRecord(item)
          if (typeof raw.id !== 'number') return null
          return {
            id: raw.id,
            front: asString(raw.front),
            back: asString(raw.back),
            created_at: asString(raw.created_at),
          }
        })
        .filter((card): card is FlashcardDetailCard => card !== null)
    : []

  return {
    summary_id: root.summary_id,
    title: asString(root.title),
    file_name: asString(root.file_name),
    card_count: typeof root.card_count === 'number' ? root.card_count : cards.length,
    cards,
  }
}

function buildFlashcardsListUrl(limit: number, offset: number) {
  const url = new URL(flashcardApi.list)
  url.searchParams.set('limit', String(limit))
  url.searchParams.set('offset', String(offset))
  return url.toString()
}

export async function listFlashcards(
  limit = 20,
  offset = 0,
  signal?: AbortSignal,
): Promise<FlashcardsListResult> {
  const response = await apiFetch(buildFlashcardsListUrl(limit, offset), {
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
    list: parseFlashcardsList(body),
  }
}

export async function getFlashcardDetail(
  summaryId: number,
  signal?: AbortSignal,
): Promise<FlashcardDetailResult> {
  const response = await apiFetch(
    `${flashcardApi.detail}/${encodeURIComponent(String(summaryId))}`,
    {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal,
    },
  )

  const { body, rawBody } = await readResponseBody(response)

  return {
    ok: response.ok,
    status: response.status,
    statusText: response.statusText,
    body,
    rawBody,
    detail: response.ok ? parseFlashcardDetail(body) : null,
  }
}

export async function deleteFlashcards(summaryId: number): Promise<DeleteFlashcardsResult> {
  const response = await apiFetch(
    `${flashcardApi.detail}/${encodeURIComponent(String(summaryId))}`,
    {
      method: 'DELETE',
      headers: { Accept: 'application/json' },
    },
  )

  const { body, rawBody } = await readResponseBody(response)
  const root = asRecord(body)

  return {
    ok: response.ok,
    status: response.status,
    statusText: response.statusText,
    body,
    rawBody,
    summary_id: typeof root.summary_id === 'number' ? root.summary_id : null,
    deleted: typeof root.deleted === 'number' ? root.deleted : 0,
  }
}

export function errorMessageOfFlashcards(result: ApiErrorResult) {
  if (result.status === 409) {
    return 'Flashcards were already generated for this summary.'
  }
  return errorMessageOf(result)
}
