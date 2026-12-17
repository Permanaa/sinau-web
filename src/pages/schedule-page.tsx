import { useEffect, useRef, useState, type ReactNode } from 'react'
import { format } from 'date-fns'
import { AlignLeft, Clock, ExternalLink, MapPin, Sparkles } from 'lucide-react'
import { AiEventDrawer } from '@/components/ai-event-drawer'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
// import { CreateEventDrawer } from '@/components/create-event-drawer'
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
  // const [isCreateOpen, setCreateOpen] = useState(false)
  // const [createFormKey, setCreateFormKey] = useState(0)
  const [isAiOpen, setAiOpen] = useState(false)
  const [aiFormKey, setAiFormKey] = useState(0)
  const [selectedEvent, setSelectedEvent] = useState<EventClickInfo['event'] | null>(null)
  const rangeRef = useRef<CalendarEventsRange | null>(null)

  function handleDatesSet(info: DatesSetInfo) {
    const next = { start: info.start.toISOString(), end: info.end.toISOString() }
    if (rangeRef.current?.start === next.start && rangeRef.current?.end === next.end) return

    rangeRef.current = next
    setRange(next)
  }

  function handleEventClick(info: EventClickInfo) {
    info.jsEvent.preventDefault()
    setSelectedEvent(info.event)
  }

  const { data, error, isError, isFetching, refetch, isFetched } = useQuery({
    queryKey: ['calendar-events', range?.start ?? null, range?.end ?? null],
    queryFn: async ({ signal }) => {
      const result = await fetchCalendarEvents(range ?? {}, signal)

      if (!result.ok) {
        throw new Error(
          result.status >= 500
            ? 'Unable to load your calendar. Please try again later.'
            : `Unable to load your calendar (HTTP ${result.status}).`,
        )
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

  const selectedLocation = selectedEvent
    ? String(selectedEvent.extendedProps.location ?? '').trim()
    : ''
  const selectedDescription = selectedEvent
    ? String(selectedEvent.extendedProps.description ?? '').trim()
    : ''
  const selectedGoogleUrl = selectedEvent?.url

  return (
    <div className="flex flex-col gap-3">
      <EventCalendar
        events={data ?? []}
        datesSet={handleDatesSet}
        eventClick={handleEventClick}
        // addButton={{
        //   text: 'Add Event',
        //   click() {
        //     setCreateFormKey((key) => key + 1)
        //     setCreateOpen(true)
        //   }
        // }}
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
      {/*<CreateEventDrawer
        open={isCreateOpen}
        onOpenChange={setCreateOpen}
        resetKey={createFormKey}
      />*/}
      <AiEventDrawer
        open={isAiOpen}
        onOpenChange={setAiOpen}
        resetKey={aiFormKey}
      />
      <Dialog
        open={selectedEvent !== null}
        onOpenChange={(open) => {
          if (!open) setSelectedEvent(null)
        }}
      >
        <DialogContent
          className="glass-blur gap-4 overflow-hidden rounded-2xl border border-white/60 p-5 shadow-[var(--glass-shadow)] ring-1 ring-white/40 sm:max-w-md dark:border-white/15 dark:ring-white/10"
          style={{ backgroundColor: 'var(--glass-fill)' }}
        >
          {selectedEvent && (
            <>
              <DialogHeader className="gap-1.5 pe-8">
                <DialogTitle className="flex items-center gap-2 text-lg leading-snug font-semibold">
                  <span
                    aria-hidden="true"
                    className="size-2.5 shrink-0 rounded-full"
                    style={{
                      backgroundColor: selectedEvent.color || 'var(--primary)',
                    }}
                  />
                  <span className="min-w-0 break-words">{selectedEvent.title}</span>
                </DialogTitle>
                <DialogDescription className="flex items-center gap-1.5">
                  <Clock className="size-3.5 shrink-0" />
                  <span>{formatEventWhen(selectedEvent)}</span>
                </DialogDescription>
              </DialogHeader>

              <div className="flex flex-col gap-2">
                {selectedLocation && (
                  <EventDetailRow icon={<MapPin className="size-4 shrink-0" />}>
                    {selectedLocation}
                  </EventDetailRow>
                )}
                {selectedDescription && (
                  <EventDetailRow icon={<AlignLeft className="size-4 shrink-0" />}>
                    <span className="whitespace-pre-wrap break-words">{selectedDescription}</span>
                  </EventDetailRow>
                )}
              </div>

              {selectedGoogleUrl && (
                <div className="flex justify-end">
                  <Button variant="outline" size="sm" asChild>
                    <a href={selectedGoogleUrl} target="_blank" rel="noopener noreferrer">
                      Open in Google Calendar
                      <ExternalLink className="size-3.5" />
                    </a>
                  </Button>
                </div>
              )}
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}

function formatEventWhen(event: EventClickInfo['event']) {
  const start = event.start
  if (!start) return 'No date'

  if (event.allDay) {
    const end = event.end ? new Date(event.end.getTime() - 1) : start
    if (format(start, 'yyyy-MM-dd') === format(end, 'yyyy-MM-dd')) {
      return `${format(start, 'EEE, MMM d, yyyy')} · All day`
    }
    return `${format(start, 'EEE, MMM d, yyyy')} – ${format(end, 'EEE, MMM d, yyyy')} · All day`
  }

  const startText = format(start, 'EEE, MMM d, yyyy · HH:mm')
  if (!event.end) return startText
  if (format(start, 'yyyy-MM-dd') === format(event.end, 'yyyy-MM-dd')) {
    return `${startText} – ${format(event.end, 'HH:mm')}`
  }
  return `${startText} – ${format(event.end, 'EEE, MMM d, yyyy · HH:mm')}`
}

function EventDetailRow({
  icon,
  children,
}: {
  icon: ReactNode
  children: ReactNode
}) {
  return (
    <div className="glass-control flex items-start gap-2.5 rounded-xl border border-white/60 px-3 py-2.5 text-sm text-foreground dark:border-white/15">
      <span className="mt-0.5 text-muted-foreground">{icon}</span>
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  )
}
