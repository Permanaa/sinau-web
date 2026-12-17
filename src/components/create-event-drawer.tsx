import { type FormEvent, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { CalendarIcon, ClockIcon } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Calendar } from '@/components/ui/calendar'
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
} from '@/components/ui/drawer'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Separator } from '@/components/ui/separator'
import { Textarea } from '@/components/ui/textarea'
import {
  DEFAULT_REMINDERS,
  ReminderField,
  toReminderPayload,
} from '@/components/reminder-field'
import {
  DEFAULT_CALENDAR_ID,
  createCalendarEvents,
  type EventReminders,
  type InsertEventItem,
} from '@/lib/api/calendar-api'

const browserTimeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'

const TIME_ZONES = Array.from(
  new Set([
    browserTimeZone,
    'Asia/Jakarta',
    'Asia/Singapore',
    'Asia/Tokyo',
    'Australia/Sydney',
    'Europe/London',
    'Europe/Berlin',
    'America/New_York',
    'America/Los_Angeles',
    'UTC',
  ]),
)

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function pad(value: number) {
  return String(value).padStart(2, '0')
}

function toTimeInput(date: Date) {
  return `${pad(date.getHours())}:${pad(date.getMinutes())}`
}

function formatDateTime(date: Date) {
  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function nextHour(offsetHours = 0) {
  const date = new Date()
  date.setMinutes(0, 0, 0)
  date.setHours(date.getHours() + 1 + offsetHours)
  return date
}

function DateTimePicker({
  id,
  value,
  onChange,
}: {
  id: string
  value: Date
  onChange: (date: Date) => void
}) {
  const [open, setOpen] = useState(false)

  function handleDaySelect(day: Date | undefined) {
    if (!day) return
    const next = new Date(value)
    next.setFullYear(day.getFullYear(), day.getMonth(), day.getDate())
    onChange(next)
  }

  function handleTimeChange(time: string) {
    const [hours, minutes] = time.split(':').map(Number)
    if (Number.isNaN(hours) || Number.isNaN(minutes)) return
    const next = new Date(value)
    next.setHours(hours, minutes, 0, 0)
    onChange(next)
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          id={id}
          type="button"
          variant="outline"
          className="glass-control h-10 w-full justify-start gap-2 rounded-xl border-white/60 px-3 text-left font-normal dark:border-white/15"
        >
          <CalendarIcon className="size-4 shrink-0 opacity-70" />
          <span className="truncate">{formatDateTime(value)}</span>
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        className="glass w-auto p-0"
        style={{ backgroundColor: 'var(--glass-fill)' }}
      >
        <Calendar
          mode="single"
          selected={value}
          onSelect={handleDaySelect}
          autoFocus
          className="bg-transparent"
        />
        <div className="flex items-center gap-2 border-t border-white/50 p-2.5 dark:border-white/10">
          <ClockIcon className="size-4 shrink-0 opacity-70" />
          <Input
            type="time"
            aria-label="Time"
            value={toTimeInput(value)}
            onChange={(event) => handleTimeChange(event.target.value)}
            className="glass-control h-8 rounded-lg border-white/60 dark:border-white/15"
          />
        </div>
      </PopoverContent>
    </Popover>
  )
}

function parseAttendees(value: string) {
  return value
    .split(/[,;\n]/)
    .map((email) => email.trim())
    .filter(Boolean)
}

function errorMessageOf(result: { status: number; body: unknown; rawBody: string }) {
  const body = result.body as { message?: unknown; error?: unknown } | null
  const message =
    (typeof body?.message === 'string' && body.message) ||
    (typeof body?.error === 'string' && body.error) ||
    (typeof result.body === 'string' && result.body) ||
    result.rawBody

  return message ? `HTTP ${result.status}: ${message}` : `HTTP ${result.status}`
}

export function CreateEventDrawer({
  open,
  onOpenChange,
  resetKey,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  resetKey?: number
}) {
  return (
    <Drawer direction="right" open={open} onOpenChange={onOpenChange}>
      <DrawerContent
        className="w-full! p-0 data-[vaul-drawer-direction=right]:sm:max-w-md!"
        style={{ backgroundColor: 'var(--glass-fill)' }}
      >
        <CreateEventForm key={resetKey} onClose={() => onOpenChange(false)} />
      </DrawerContent>
    </Drawer>
  )
}

function CreateEventForm({ onClose }: { onClose: () => void }) {
  const queryClient = useQueryClient()
  const [summary, setSummary] = useState('')
  const [description, setDescription] = useState('')
  const [location, setLocation] = useState('')
  const [start, setStart] = useState<Date>(() => nextHour())
  const [end, setEnd] = useState<Date>(() => nextHour(1))
  const [timeZone, setTimeZone] = useState(browserTimeZone)
  const [attendees, setAttendees] = useState('')
  const [reminders, setReminders] = useState<EventReminders>(DEFAULT_REMINDERS)

  const createEvent = useMutation({
    mutationFn: async (item: InsertEventItem) => {
      const result = await createCalendarEvents({
        calendar_id: DEFAULT_CALENDAR_ID,
        events: [item],
      })

      if (!result.ok) throw new Error(errorMessageOf(result))
      return result
    },
    onSuccess: () => {
      toast.success('Event created')
      void queryClient.invalidateQueries({ queryKey: ['calendar-events'] })
      onClose()
    },
    onError: (mutationError) => {
      toast.error('Unable to create event', {
        description: mutationError instanceof Error ? mutationError.message : undefined,
        duration: 8000,
      })
    },
  })

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (createEvent.isPending) return

    const trimmedSummary = summary.trim()
    if (!trimmedSummary) {
      toast.error('Event title is required.')
      return
    }
    if (end <= start) {
      toast.error('End time must be after start time.')
      return
    }

    const attendeeList = parseAttendees(attendees)
    const invalidEmail = attendeeList.find((email) => !EMAIL_PATTERN.test(email))
    if (invalidEmail) {
      toast.error(`Invalid attendee email: ${invalidEmail}`)
      return
    }

    const item: InsertEventItem = {
      summary: trimmedSummary,
      description: description.trim(),
      location: location.trim(),
      start: start.toISOString(),
      end: end.toISOString(),
      time_zone: timeZone,
      attendees: attendeeList,
    }

    const reminderPayload = toReminderPayload(reminders)
    if (reminderPayload) item.reminders = reminderPayload

    createEvent.mutate(item)
  }

  return (
    <form onSubmit={handleSubmit} className="flex h-full flex-col">
      <DrawerHeader className="gap-1 border-b border-white/50 p-5 dark:border-white/10">
        <DrawerTitle className="text-lg font-semibold tracking-tight">
          New event
        </DrawerTitle>
        <DrawerDescription>Add an event to your Google Calendar.</DrawerDescription>
      </DrawerHeader>

      <div className="flex min-h-0 grow flex-col gap-4 overflow-y-auto p-5">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="event-summary">
            Title <span className="text-destructive">*</span>
          </Label>
          <Input
            id="event-summary"
            value={summary}
            onChange={(event) => setSummary(event.target.value)}
            placeholder="Coffee with the team"
            autoFocus
            className="glass-control h-10 rounded-xl border-white/60 dark:border-white/15"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="event-start">
              Start <span className="text-destructive">*</span>
            </Label>
            <DateTimePicker id="event-start" value={start} onChange={setStart} />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="event-end">
              End <span className="text-destructive">*</span>
            </Label>
            <DateTimePicker id="event-end" value={end} onChange={setEnd} />
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="event-time-zone">Time zone</Label>
          <Select value={timeZone} onValueChange={setTimeZone}>
            <SelectTrigger
              id="event-time-zone"
              className="glass-control h-10 w-full rounded-xl border-white/60 dark:border-white/15"
            >
              <SelectValue placeholder="Select a time zone" />
            </SelectTrigger>
            <SelectContent className="glass">
              {TIME_ZONES.map((zone) => (
                <SelectItem key={zone} value={zone}>
                  {zone}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="event-location">Location</Label>
          <Input
            id="event-location"
            value={location}
            onChange={(event) => setLocation(event.target.value)}
            placeholder="Office, Zoom link, or address"
            className="glass-control h-10 rounded-xl border-white/60 dark:border-white/15"
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="event-attendees">Attendees</Label>
          <Input
            id="event-attendees"
            value={attendees}
            onChange={(event) => setAttendees(event.target.value)}
            placeholder="ada@example.com, grace@example.com"
            className="glass-control h-10 rounded-xl border-white/60 dark:border-white/15"
          />
          <p className="text-xs text-muted-foreground">
            Separate multiple emails with commas.
          </p>
        </div>

        <div className="flex flex-col gap-1.5">
          <ReminderField
            idPrefix="event"
            value={reminders}
            onChange={setReminders}
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="event-description">Description</Label>
          <Textarea
            id="event-description"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            placeholder="Add an agenda or notes…"
            rows={4}
            className="glass-control min-h-24 rounded-xl border-white/60 dark:border-white/15"
          />
        </div>
      </div>

      <Separator className="bg-white/60 dark:bg-white/10" />

      <DrawerFooter className="flex-row justify-end gap-2 p-5">
        <DrawerClose asChild>
          <Button
            type="button"
            variant="outline"
            className="glass h-10 rounded-xl px-4"
            disabled={createEvent.isPending}
          >
            Cancel
          </Button>
        </DrawerClose>
        <Button type="submit" className="h-10 rounded-xl px-5" disabled={createEvent.isPending}>
          {createEvent.isPending ? 'Saving…' : 'Create event'}
        </Button>
      </DrawerFooter>
    </form>
  )
}
