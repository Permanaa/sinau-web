import { useEffect, useRef, useState } from 'react'
import { Sparkles } from 'lucide-react'
import { AiEventDrawer } from '@/components/ai-event-drawer'
import { CreateEventDrawer } from '@/components/create-event-drawer'
import type { DatesSetInfo, EventClickInfo } from '@fullcalendar/react'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { toast } from 'sonner'
import { EventCalendar } from '@/components/event-calendar'
import {
  type CalendarEventsRange,
  fetchCalendarEvents,
  parseCalendarEventsResponse,
  toEventInputs,
} from '@/lib/api/calendar-api'

export default function SchedulePage() {
  const [range, setRange] = useState<CalendarEventsRange | null>(null)
  const [isCreateOpen, setCreateOpen] = useState(false)
  const [createFormKey, setCreateFormKey] = useState(0)
  const [isAiOpen, setAiOpen] = useState(false)
  const [aiFormKey, setAiFormKey] = useState(0)
  const rangeRef = useRef<CalendarEventsRange | null>(null)

  function handleDatesSet(info: DatesSetInfo) {
    const next = { start: info.start.toISOString(), end: info.end.toISOString() }
    if (rangeRef.current?.start === next.start && rangeRef.current?.end === next.end) return

    rangeRef.current = next
    setRange(next)
  }

  function handleEventClick(info: EventClickInfo) {
    if (!info.event.url) return

    info.jsEvent.preventDefault()
    window.open(info.event.url, '_blank', 'noopener,noreferrer')
  }

  const { data, error, isError, isFetching, refetch, isFetched } = useQuery({
    queryKey: ['calendar-events', range?.start ?? null, range?.end ?? null],
    queryFn: async ({ signal }) => {
      const result = await fetchCalendarEvents(range ?? {}, signal)

      if (!result.ok) {
        throw new Error(`Unable to load your calendar (HTTP ${result.status}).`)
      }

      return toEventInputs(parseCalendarEventsResponse(result.body).events)
    },
    enabled: range !== null,
    placeholderData: keepPreviousData,
  })

  useEffect(() => {
    if (!isFetching || isFetched) return

    const toastId = toast.loading('Loading your Google Calendar…', {
      duration: Infinity,
      dismissible: false,
    })

    return () => {
      toast.dismiss(toastId)
    }
  }, [isFetching, isFetched])

  useEffect(() => {
    if (!isError || isFetching) return

    const toastId = toast.error('Unable to load your calendar', {
      description: error instanceof Error ? error.message : 'Unable to load your calendar.',
      duration: 8000,
      action: { label: 'Retry', onClick: () => void refetch() },
    })

    return () => {
      toast.dismiss(toastId)
    }
  }, [isError, isFetching, error, refetch])

  return (
    <div className="flex flex-col gap-3">
      <EventCalendar
        events={data ?? []}
        datesSet={handleDatesSet}
        eventClick={handleEventClick}
        addButton={{
          text: 'Add Event',
          click() {
            setCreateFormKey((key) => key + 1)
            setCreateOpen(true)
          }
        }}
        toolbarActions={[
          {
            key: 'add-with-ai',
            text: 'Add with AI',
            hint: 'Generate events from text or an image',
            icon: <Sparkles className="size-4 text-violet-600 dark:text-violet-300" />,
            click() {
              setAiFormKey((key) => key + 1)
              setAiOpen(true)
            },
          },
        ]}
      />
      <CreateEventDrawer
        open={isCreateOpen}
        onOpenChange={setCreateOpen}
        resetKey={createFormKey}
      />
      <AiEventDrawer
        open={isAiOpen}
        onOpenChange={setAiOpen}
        resetKey={aiFormKey}
      />
    </div>
  )
}
