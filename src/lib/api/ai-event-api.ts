import type {
  EventReminders,
  InsertEventItem,
  ReminderOverride,
} from '@/lib/api/calendar-api'

const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:8080/api/v1'
).replace(/\/$/, '')

const AI_EVENTS_URL = (
  import.meta.env.VITE_AI_EVENTS_URL || `${API_BASE_URL}/calendar/events/generate`
).replace(/\/$/, '')

export type GenerateCalendarEventsInput = {
  text?: string
  image?: {
    file: File
  }
  calendarId?: string
  timeZone?: string
}

export type GenerateCalendarEventsResult = {
  ok: boolean
  status: number
  statusText: string
  body: unknown
  rawBody: string
  events: InsertEventItem[]
  warnings: string[]
  extraction: Record<string, unknown> | null
  provider: string | null
  calendarId: string | null
  empty: boolean
}

function asRecord(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === 'object' ? (value as Record<string, unknown>) : {}
}

function asString(value: unknown): string | null {
  return typeof value === 'string' && value.trim().length > 0 ? value.trim() : null
}

function extractEventList(payload: unknown): unknown[] {
  if (Array.isArray(payload)) return payload

  const root = asRecord(payload)
  const candidates = [root.events, asRecord(root.data).events, asRecord(root.body).events]
  const list = candidates.find((candidate) => Array.isArray(candidate))

  return Array.isArray(list) ? list : []
}

function toReminderOverride(value: unknown): ReminderOverride | null {
  const raw = asRecord(value)
  const method = raw.method

  if (method !== 'popup' && method !== 'email') return null
  if (typeof raw.minutes !== 'number' || !Number.isFinite(raw.minutes) || raw.minutes < 0) {
    return null
  }

  return { method, minutes: raw.minutes }
}

function parseReminders(value: unknown): EventReminders | undefined {
  if (value === null || typeof value !== 'object') return undefined

  const raw = asRecord(value)
  const useDefault = raw.use_default === true

  if (useDefault) return { use_default: true, overrides: [] }

  const seen = new Set<string>()
  const overrides: ReminderOverride[] = []

  if (Array.isArray(raw.overrides)) {
    for (const entry of raw.overrides) {
      const override = toReminderOverride(entry)
      if (!override) continue

      const key = `${override.method}:${override.minutes}`
      if (seen.has(key)) continue

      seen.add(key)
      overrides.push(override)
      if (overrides.length >= 5) break
    }
  }

  if (overrides.length === 0) return undefined
  return { use_default: false, overrides }
}

function toInsertEventItem(value: unknown): InsertEventItem | null {
  const raw = asRecord(asRecord(value).event ?? value)
  const summary = asString(raw.summary)
  const start = asString(raw.start) ?? asString(asRecord(raw.start).dateTime)
  const end = asString(raw.end) ?? asString(asRecord(raw.end).dateTime)

  if (!summary || !start || !end) return null

  const attendees = Array.isArray(raw.attendees)
    ? raw.attendees
        .map((attendee) =>
          typeof attendee === 'string' ? attendee.trim() : asString(asRecord(attendee).email),
        )
        .filter((email): email is string => Boolean(email))
    : []

  const item: InsertEventItem = {
    summary,
    start,
    end,
  }

  const description = asString(raw.description)
  if (description) item.description = description

  const location = asString(raw.location)
  if (location) item.location = location

  const timeZone = asString(raw.time_zone) ?? asString(raw.timeZone)
  if (timeZone) item.time_zone = timeZone

  if (attendees.length > 0) item.attendees = attendees

  const reminders = parseReminders(raw.reminders)
  if (reminders) item.reminders = reminders

  return item
}

export function parseGeneratedEvents(payload: unknown): InsertEventItem[] {
  return extractEventList(payload)
    .map(toInsertEventItem)
    .filter((item): item is InsertEventItem => item !== null)
}

function parseWarnings(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((warning): warning is string => typeof warning === 'string' && warning.length > 0)
    : []
}

function parseExtraction(value: unknown): Record<string, unknown> | null {
  const extraction = asRecord(value)
  return Object.keys(extraction).length > 0 ? extraction : null
}

export function errorMessageOf(result: { status: number; body: unknown; rawBody: string }) {
  const body = result.body as { message?: unknown; error?: unknown } | null
  const message =
    (typeof body?.message === 'string' && body.message) ||
    (typeof body?.error === 'string' && body.error) ||
    (typeof result.body === 'string' && result.body) ||
    result.rawBody

  return message ? `HTTP ${result.status}: ${message}` : `HTTP ${result.status}`
}

export async function generateCalendarEvents(
  input: GenerateCalendarEventsInput,
  signal?: AbortSignal,
): Promise<GenerateCalendarEventsResult> {
  const text = input.text?.trim() ?? ''
  const imageFile = input.image?.file

  let request: RequestInit

  if (imageFile) {
    const form = new FormData()
    if (text) form.append('text', text)
    form.append('image', imageFile)
    if (imageFile.type) form.append('mime_type', imageFile.type)
    if (input.calendarId) form.append('calendar_id', input.calendarId)
    if (input.timeZone) form.append('time_zone', input.timeZone)

    request = {
      method: 'POST',
      credentials: 'include',
      headers: { Accept: 'application/json' },
      body: form,
      signal,
    }
  } else {
    const payload: Record<string, unknown> = { text }
    if (input.calendarId) payload.calendar_id = input.calendarId
    if (input.timeZone) payload.time_zone = input.timeZone

    request = {
      method: 'POST',
      credentials: 'include',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
      signal,
    }
  }

  const response = await fetch(AI_EVENTS_URL, request)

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

  const empty = response.status === 422
  const ok = response.ok || empty
  const root = asRecord(body)

  return {
    ok,
    status: response.status,
    statusText: response.statusText,
    body,
    rawBody,
    events: ok ? parseGeneratedEvents(body) : [],
    warnings: parseWarnings(root.warnings),
    extraction: parseExtraction(root.extraction),
    provider: asString(root.provider),
    calendarId: asString(root.calendar_id),
    empty,
  }
}
