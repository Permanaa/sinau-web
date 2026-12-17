import type { EventInput } from '@fullcalendar/react'

const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:8080/api/v1'
).replace(/\/$/, '')

export const calendarApi = {
  events: `${API_BASE_URL}/calendar/events`,
} as const

export type CalendarEventsRange = {
  start?: string | null
  end?: string | null
}

export const DEFAULT_CALENDAR_ID = 'primary'

export type ReminderMethod = 'popup' | 'email'

export type ReminderOverride = {
  method: ReminderMethod
  minutes: number
}

export type EventReminders = {
  use_default: boolean
  overrides: ReminderOverride[]
}

export type InsertEventItem = {
  summary: string
  description?: string
  location?: string
  start: string
  end: string
  time_zone?: string
  attendees?: string[]
  reminders?: EventReminders
}

export type CreateCalendarEventsRequest = {
  calendar_id: string
  events: InsertEventItem[]
}

export type CalendarEventsWriteResult = {
  ok: boolean
  status: number
  statusText: string
  body: unknown
  rawBody: string
}

export function buildCalendarEventsUrl(range: CalendarEventsRange = {}) {
  const url = new URL(calendarApi.events)
  if (range.start) url.searchParams.set('start', range.start)
  if (range.end) url.searchParams.set('end', range.end)
  return url.toString()
}

export type AccessTokenHit = {
  token: string
  path: string
}

export type CalendarEventsCallResult = {
  url: string
  status: number
  statusText: string
  ok: boolean
  durationMs: number
  headers: Record<string, string>
  body: unknown
  rawBody: string
  accessToken: AccessTokenHit | null
}

const TOKEN_KEY_PATTERN = /access[_-]?token/i
const GOOGLE_TOKEN_PREFIXES = ['ya29.', '1//']

function looksLikeGoogleToken(value: string) {
  return GOOGLE_TOKEN_PREFIXES.some((prefix) => value.startsWith(prefix)) || value.length > 60
}

function joinPath(path: string, key: string | number) {
  return path ? `${path}.${key}` : String(key)
}

function entriesOf(value: object): Array<[string | number, unknown]> {
  return Array.isArray(value)
    ? value.map((item, index) => [index, item] as [number, unknown])
    : Object.entries(value as Record<string, unknown>)
}

export function findAccessToken(payload: unknown): AccessTokenHit | null {
  const seen = new Set<object>()

  const walk = (value: unknown, path: string): AccessTokenHit | null => {
    if (value === null || typeof value !== 'object') return null
    if (seen.has(value)) return null
    seen.add(value)

    const entries = entriesOf(value)

    for (const [key, child] of entries) {
      if (typeof child === 'string' && TOKEN_KEY_PATTERN.test(String(key))) {
        return { token: child, path: joinPath(path, key) }
      }
    }

    for (const [key, child] of entries) {
      const hit = walk(child, joinPath(path, key))
      if (hit) return hit
    }

    for (const [key, child] of entries) {
      if (typeof child === 'string' && looksLikeGoogleToken(child)) {
        return { token: child, path: joinPath(path, key) }
      }
    }

    return null
  }

  return walk(payload, '')
}

type GoogleDateInfo = {
  date?: string | null
  dateTime?: string | null
  timeZone?: string | null
}

export type GoogleCalendarEvent = {
  id?: string | null
  summary?: string | null
  description?: string | null
  location?: string | null
  status?: string | null
  htmlLink?: string | null
  colorId?: string | null
  start?: GoogleDateInfo | null
  end?: GoogleDateInfo | null
  [key: string]: unknown
}

export type CalendarEventsResponse = {
  count: number
  start: string | null
  end: string | null
  events: GoogleCalendarEvent[]
}

function asRecord(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === 'object' ? (value as Record<string, unknown>) : {}
}

function asString(value: unknown): string | null {
  return typeof value === 'string' && value.length > 0 ? value : null
}

function asNumber(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null
}

function asDateInput(value: unknown): string | null {
  return asString(value) ?? asString(asRecord(value).dateTime) ?? asString(asRecord(value).date)
}

export function parseCalendarEventsResponse(payload: unknown): CalendarEventsResponse {
  const root = asRecord(payload)
  const body = Array.isArray(root.events) || root.data === undefined ? root : asRecord(root.data)
  const rawEvents = Array.isArray(body.events) ? body.events : []

  const events = rawEvents
    .map((item) => asRecord(asRecord(item).event ?? item))
    .filter((event) => Object.keys(event).length > 0)

  return {
    count: asNumber(body.count) ?? events.length,
    start: asDateInput(body.start),
    end: asDateInput(body.end),
    events,
  }
}

export function toEventInputs(events: GoogleCalendarEvent[]): EventInput[] {
  const inputs: EventInput[] = []

  events.forEach((event, index) => {
    if (event.status === 'cancelled') return

    const start = asString(event.start?.dateTime) ?? asString(event.start?.date)
    if (!start) return

    const end = asString(event.end?.dateTime) ?? asString(event.end?.date)
    const allDay = Boolean(asString(event.start?.date)) && !asString(event.start?.dateTime)

    inputs.push({
      id: asString(event.id) ?? `google-event-${index}`,
      title: asString(event.summary) ?? 'Untitled event',
      start,
      end: end ?? undefined,
      allDay,
      url: asString(event.htmlLink) ?? undefined,
      extendedProps: {
        description: asString(event.description),
        location: asString(event.location),
        googleEventId: asString(event.id),
        googleColorId: asString(event.colorId),
        googleStatus: asString(event.status),
      },
    })
  })

  return inputs
}

export async function createCalendarEvents(
  payload: CreateCalendarEventsRequest,
  signal?: AbortSignal,
): Promise<CalendarEventsWriteResult> {
  const response = await fetch(calendarApi.events, {
    method: 'POST',
    credentials: 'include',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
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

  return {
    ok: response.ok,
    status: response.status,
    statusText: response.statusText,
    body,
    rawBody,
  }
}

export function buildCalendarEventUrl(eventId: string, calendarId: string = DEFAULT_CALENDAR_ID) {
  const url = new URL(`${calendarApi.events}/${encodeURIComponent(eventId)}`)
  if (calendarId.trim()) url.searchParams.set('calendar_id', calendarId.trim())
  return url.toString()
}

export async function deleteCalendarEvent(
  eventId: string,
  calendarId: string = DEFAULT_CALENDAR_ID,
  signal?: AbortSignal,
): Promise<CalendarEventsWriteResult> {
  const id = eventId.trim()
  if (!id) throw new Error('Event id is required.')

  const response = await fetch(buildCalendarEventUrl(id, calendarId), {
    method: 'DELETE',
    credentials: 'include',
    headers: { Accept: 'application/json' },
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

  return {
    ok: response.ok,
    status: response.status,
    statusText: response.statusText,
    body,
    rawBody,
  }
}

export async function fetchCalendarEvents(
  range: CalendarEventsRange = {},
  signal?: AbortSignal,
): Promise<CalendarEventsCallResult> {
  const url = buildCalendarEventsUrl(range)
  const started = performance.now()
  const response = await fetch(url, {
    method: 'GET',
    credentials: 'include',
    headers: { Accept: 'application/json' },
    signal,
  })

  const rawBody = await response.text()
  const durationMs = Math.round(performance.now() - started)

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

  return {
    url,
    status: response.status,
    statusText: response.statusText,
    ok: response.ok,
    durationMs,
    headers: Object.fromEntries(response.headers.entries()),
    body,
    rawBody,
    accessToken: findAccessToken(body),
  }
}
