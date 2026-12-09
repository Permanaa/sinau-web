import { useCallback, useEffect, useRef, useState } from 'react'
import type { DatesSetInfo, EventInput } from '@fullcalendar/react'
import { toast } from 'sonner'
import { EventCalendar } from '@/components/event-calendar'
import {
  type CalendarEventsRange,
  fetchCalendarEvents,
  parseCalendarEventsResponse,
  toEventInputs,
} from '@/lib/api/calendar-api'

type LoadStatus = 'loading' | 'ready' | 'error'

export default function SchedulePage() {
  const [events, setEvents] = useState<EventInput[]>([])
  const [status, setStatus] = useState<LoadStatus>('loading')
  const [error, setError] = useState<string | null>(null)
  const [range, setRange] = useState<CalendarEventsRange | null>(null)
  const [requestId, setRequestId] = useState(0)
  const rangeRef = useRef<CalendarEventsRange | null>(null)

  function handleDatesSet(info: DatesSetInfo) {
    const next = { start: info.start.toISOString(), end: info.end.toISOString() }
    if (rangeRef.current?.start === next.start && rangeRef.current?.end === next.end) return

    rangeRef.current = next
    setStatus('loading')
    setError(null)
    setRange(next)
  }

  useEffect(() => {
    if (!range) return

    const controller = new AbortController()

    fetchCalendarEvents(range, controller.signal)
      .then((result) => {
        if (controller.signal.aborted) return

        if (!result.ok) {
          throw new Error(`Unable to load your calendar (HTTP ${result.status}).`)
        }

        const response = parseCalendarEventsResponse(result.body)
        setEvents(toEventInputs(response.events))
        setStatus('ready')
      })
      .catch((cause: unknown) => {
        if (controller.signal.aborted) return

        setError(cause instanceof Error ? cause.message : 'Unable to load your calendar.')
        setStatus('error')
      })

    return () => controller.abort()
  }, [range, requestId])

  useEffect(() => {
    if (status !== 'loading') return

    const toastId = toast.loading('Loading your Google Calendar…', {
      duration: Infinity,
      dismissible: false,
    })

    return () => {
      toast.dismiss(toastId)
    }
  }, [status])

  const retry = useCallback(() => {
    setStatus('loading')
    setError(null)
    setRequestId((id) => id + 1)
  }, [])

  useEffect(() => {
    if (status !== 'error' || !error) return

    const toastId = toast.error('Unable to load your calendar', {
      description: error,
      duration: 8000,
      action: { label: 'Retry', onClick: retry },
    })

    return () => {
      toast.dismiss(toastId)
    }
  }, [status, error, retry])

  return (
    <div className="flex flex-col gap-3">
      <EventCalendar events={events} datesSet={handleDatesSet} />
    </div>
  )
}
