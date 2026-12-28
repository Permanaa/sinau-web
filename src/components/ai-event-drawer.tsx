import { type DragEvent, type FormEvent, useRef, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import {
  ArrowLeft,
  Bell,
  CalendarDays,
  FileJson,
  ImagePlus,
  MapPin,
  Sparkles,
  Users,
  X,
} from 'lucide-react'
import { toast } from 'sonner'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
} from '@/components/ui/drawer'
import { Label } from '@/components/ui/label'
import { Separator } from '@/components/ui/separator'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Textarea } from '@/components/ui/textarea'
import {
  DEFAULT_REMINDERS,
  ReminderField,
  describeReminders,
  toReminderPayload,
} from '@/components/reminder-field'
import {
  DEFAULT_CALENDAR_ID,
  type EventReminders,
  type InsertEventItem,
  createCalendarEvents,
} from '@/lib/api/calendar-api'
import {
  type GenerateCalendarEventsResult,
  generateCalendarEvents,
} from '@/lib/api/ai-event-api'
import { errorMessageOf } from '@/lib/api/api-error'

const MAX_IMAGE_BYTES = 10 * 1024 * 1024
const ACCEPTED_IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp']
const DATE_ONLY_PATTERN = /^\d{4}-\d{2}-\d{2}$/

type InputMode = 'text' | 'image'
type Step = 'compose' | 'review'

type DraftEvent = InsertEventItem & { id: string }

type SelectedImage = {
  file: File
  dataUrl: string
}

function browserTimeZone() {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
  } catch {
    return 'UTC'
  }
}

const TIME_ZONES = Array.from(
  new Set([
    browserTimeZone(),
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

function parseDateValue(value: string) {
  if (DATE_ONLY_PATTERN.test(value)) {
    const [year, month, day] = value.split('-').map(Number)
    return new Date(year, month - 1, day)
  }

  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? null : date
}

function formatTime(date: Date) {
  return date.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })
}

function formatEventRange(event: InsertEventItem) {
  const start = parseDateValue(event.start)
  if (!start) return event.start

  const end = parseDateValue(event.end)
  const isAllDay = DATE_ONLY_PATTERN.test(event.start)

  if (!end) {
    return start.toLocaleDateString(undefined, {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    })
  }

  const startDate = start.toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })

  if (isAllDay) return `${startDate} · All day`

  const sameDay = start.toDateString() === end.toDateString()
  const endLabel = sameDay
    ? formatTime(end)
    : `${end.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}, ${formatTime(end)}`

  return `${startDate}, ${formatTime(start)} – ${endLabel}`
}

function stripDraft(draft: DraftEvent): InsertEventItem {
  const item: InsertEventItem = {
    summary: draft.summary,
    description: draft.description,
    location: draft.location,
    start: draft.start,
    end: draft.end,
    time_zone: draft.time_zone,
    attendees: draft.attendees,
  }

  const reminders = toReminderPayload(draft.reminders)
  if (reminders) item.reminders = reminders

  return item
}

function readImage(file: File): Promise<SelectedImage> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()

    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : ''

      if (!dataUrl) {
        reject(new Error('Unable to read that image.'))
        return
      }

      resolve({ file, dataUrl })
    }

    reader.onerror = () => reject(new Error('Unable to read that image.'))
    reader.readAsDataURL(file)
  })
}

function ReviewEventCard({
  event,
  selected,
  onToggle,
  onRemindersChange,
}: {
  event: DraftEvent
  selected: boolean
  onToggle: () => void
  onRemindersChange: (reminders: EventReminders) => void
}) {
  const reminders = event.reminders ?? DEFAULT_REMINDERS
  const reminderLines = describeReminders(event.reminders)

  return (
    <div
      className={`glass-control flex flex-col rounded-2xl border border-glass-border-strong transition-colors ${
        selected ? 'bg-white/45 dark:bg-white/10' : ''
      }`}
    >
      <label className="flex cursor-pointer gap-3 p-3">
        <input
          type="checkbox"
          checked={selected}
          onChange={onToggle}
          aria-label={`Include ${event.summary}`}
          className="mt-0.5 size-4 shrink-0 accent-violet-600"
        />
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <div className="flex items-start justify-between gap-2">
            <p className="min-w-0 flex-1 text-sm leading-snug font-medium wrap-break-word">
              {event.summary}
            </p>
            <Badge variant="secondary" className="shrink-0">
              {DATE_ONLY_PATTERN.test(event.start) ? 'All day' : 'Timed'}
            </Badge>
          </div>

          <p className="flex items-start gap-1.5 text-xs text-muted-foreground">
            <CalendarDays className="mt-px size-3.5 shrink-0" aria-hidden="true" />
            <span className="wrap-break-word">{formatEventRange(event)}</span>
          </p>

          {event.location ? (
            <p className="flex items-start gap-1.5 text-xs text-muted-foreground">
              <MapPin className="mt-px size-3.5 shrink-0" aria-hidden="true" />
              <span className="wrap-break-word">{event.location}</span>
            </p>
          ) : null}

          {event.attendees && event.attendees.length > 0 ? (
            <p className="flex items-start gap-1.5 text-xs text-muted-foreground">
              <Users className="mt-px size-3.5 shrink-0" aria-hidden="true" />
              <span className="wrap-break-word">{event.attendees.join(', ')}</span>
            </p>
          ) : null}

          {event.description ? (
            <p className="line-clamp-2 text-xs text-muted-foreground">{event.description}</p>
          ) : null}
        </div>
      </label>

      <div className="flex flex-col gap-2 border-t border-glass-border px-3 py-3">
        {reminderLines.length > 0 ? (
          <p className="flex items-start gap-1.5 text-xs text-muted-foreground">
            <Bell className="mt-px size-3.5 shrink-0" aria-hidden="true" />
            <span className="wrap-break-word">{reminderLines.join(' · ')}</span>
          </p>
        ) : null}
        <ReminderField
          idPrefix={`draft-${event.id}`}
          value={reminders}
          onChange={onRemindersChange}
        />
      </div>
    </div>
  )
}

export function AiEventDrawer({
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
        className="w-full! p-0 data-[vaul-drawer-direction=right]:sm:max-w-lg!"
        style={{ backgroundColor: 'var(--glass-fill)' }}
      >
        <AiEventForm key={resetKey} onClose={() => onOpenChange(false)} />
      </DrawerContent>
    </Drawer>
  )
}

function AiEventForm({ onClose }: { onClose: () => void }) {
  const queryClient = useQueryClient()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [step, setStep] = useState<Step>('compose')
  const [mode, setMode] = useState<InputMode>('text')
  const [prompt, setPrompt] = useState('')
  const [timeZone, setTimeZone] = useState(browserTimeZone)
  const [image, setImage] = useState<SelectedImage | null>(null)
  const [isDragging, setDragging] = useState(false)
  const [drafts, setDrafts] = useState<DraftEvent[]>([])
  const [warnings, setWarnings] = useState<string[]>([])
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const [showRequestBody, setShowRequestBody] = useState(false)

  const generate = useMutation({
    mutationFn: async () => {
      const result: GenerateCalendarEventsResult = await generateCalendarEvents({
        text: mode === 'text' ? prompt.trim() : '',
        image: mode === 'image' && image ? { file: image.file } : undefined,
        timeZone: timeZone || undefined,
      })

      if (!result.ok) throw new Error(errorMessageOf(result))

      return { events: result.events, warnings: result.warnings, empty: result.empty }
    },
    onSuccess: ({ events, warnings: generatedWarnings, empty }) => {
      if (empty || events.length === 0) {
        setWarnings([])
        toast.info('No events found', {
          description:
            'The AI could not find any calendar events in that input. Try adding more detail.',
          duration: 8000,
        })
        return
      }

      const nextDrafts = events.map((event, index) => ({
        ...event,
        id: `${Date.now()}-${index}`,
      }))

      setDrafts(nextDrafts)
      setSelectedIds(new Set(nextDrafts.map((event) => event.id)))
      setWarnings(generatedWarnings)
      setShowRequestBody(false)
      setStep('review')
    },
    onError: (mutationError) => {
      toast.error('Unable to generate events', {
        description: mutationError instanceof Error ? mutationError.message : undefined,
        duration: 8000,
      })
    },
  })

  const insert = useMutation({
    mutationFn: async () => {
      const events = drafts
        .filter((event) => selectedIds.has(event.id))
        .map((event) => stripDraft(event))

      if (events.length === 0) {
        throw new Error('Select at least one event to insert.')
      }

      const result = await createCalendarEvents({
        calendar_id: DEFAULT_CALENDAR_ID,
        events,
      })

      if (!result.ok) throw new Error(errorMessageOf(result))
      return { count: events.length }
    },
    onSuccess: ({ count }) => {
      toast.success(count === 1 ? 'Event added to your calendar' : `${count} events added to your calendar`)
      void queryClient.invalidateQueries({ queryKey: ['calendar-events'] })
      onClose()
    },
    onError: (mutationError) => {
      toast.error('Unable to insert events', {
        description: mutationError instanceof Error ? mutationError.message : undefined,
        duration: 8000,
      })
    },
  })

  async function selectImage(file: File | undefined) {
    if (!file) return

    if (!ACCEPTED_IMAGE_TYPES.includes(file.type)) {
      toast.error('Unsupported image', {
        description: 'Choose a PNG, JPG, or WEBP image.',
      })
      return
    }

    if (file.size > MAX_IMAGE_BYTES) {
      toast.error('Image is too large', {
        description: 'Choose an image smaller than 10 MB.',
      })
      return
    }

    try {
      setImage(await readImage(file))
    } catch (readError) {
      toast.error('Unable to read image', {
        description: readError instanceof Error ? readError.message : undefined,
      })
    }
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault()
    setDragging(false)
    void selectImage(event.dataTransfer.files[0])
  }

  function handleCompose(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (generate.isPending) return

    if (mode === 'text' && !prompt.trim()) {
      toast.error('Describe the events you want to add.')
      return
    }

    if (mode === 'image' && !image) {
      toast.error('Choose an image to generate events from.')
      return
    }

    generate.mutate()
  }

  function toggleEvent(id: string) {
    setSelectedIds((current) => {
      const next = new Set(current)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  function updateEventReminders(id: string, reminders: EventReminders) {
    setDrafts((current) =>
      current.map((event) => (event.id === id ? { ...event, reminders } : event)),
    )
  }

  const allSelected = drafts.length > 0 && selectedIds.size === drafts.length
  const selectedEvents = drafts.filter((event) => selectedIds.has(event.id))
  const requestBody = {
    calendar_id: DEFAULT_CALENDAR_ID,
    events: selectedEvents.map((event) => stripDraft(event)),
  }

  const isReview = step === 'review'

  return (
    <form onSubmit={handleCompose} className="flex h-full flex-col">
      <DrawerHeader className="gap-1 border-b border-glass-border p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="flex flex-col gap-1">
            <DrawerTitle className="text-lg font-semibold tracking-tight">
              {isReview ? 'Review events' : 'Add events with AI'}
            </DrawerTitle>
            <DrawerDescription>
              {isReview
                ? 'Check the generated events before adding them to your calendar.'
                : 'Describe your plans or upload an image, then review before inserting.'}
            </DrawerDescription>
          </div>
          <Badge variant="outline" className="shrink-0 gap-1">
            <Sparkles className="size-3 text-violet-600 dark:text-violet-300" aria-hidden="true" />
            AI
          </Badge>
        </div>
      </DrawerHeader>

      {isReview ? (
        <>
          <div className="flex min-h-0 grow flex-col gap-3 overflow-y-auto p-5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs text-muted-foreground">
                {selectedIds.size} of {drafts.length} selected
              </p>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() =>
                  setSelectedIds(
                    allSelected ? new Set() : new Set(drafts.map((event) => event.id)),
                  )
                }
              >
                {allSelected ? 'Clear all' : 'Select all'}
              </Button>
            </div>

            {warnings.length > 0 ? (
              <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-3">
                <p className="text-xs font-medium text-amber-700 dark:text-amber-300">
                  Heads up
                </p>
                <ul className="mt-1 flex list-disc flex-col gap-1 pl-4 text-xs text-muted-foreground">
                  {warnings.map((warning, index) => (
                    <li key={`${index}-${warning}`}>{warning}</li>
                  ))}
                </ul>
              </div>
            ) : null}

            <div className="flex flex-col gap-2">
              {drafts.map((event) => (
                <ReviewEventCard
                  key={event.id}
                  event={event}
                  selected={selectedIds.has(event.id)}
                  onToggle={() => toggleEvent(event.id)}
                  onRemindersChange={(reminders) => updateEventReminders(event.id, reminders)}
                />
              ))}
            </div>

            <div className="flex flex-col gap-2">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="self-start"
                onClick={() => setShowRequestBody((current) => !current)}
              >
                <FileJson aria-hidden="true" />
                {showRequestBody ? 'Hide request body' : 'Preview request body'}
              </Button>
              {showRequestBody ? (
                <pre className="max-h-64 overflow-auto rounded-xl border border-glass-border-strong bg-black/5 p-3 text-[11px] leading-relaxed dark:bg-black/30">
                  {JSON.stringify(requestBody, null, 2)}
                </pre>
              ) : null}
            </div>
          </div>

          <Separator className="bg-white/60 dark:bg-white/10" />

          <DrawerFooter className="flex-row justify-end gap-2 p-5">
            <Button
              type="button"
              variant="outline"
              className="glass h-10 rounded-xl px-4"
              onClick={() => setStep('compose')}
              disabled={insert.isPending}
            >
              <ArrowLeft aria-hidden="true" />
              Back
            </Button>
            <Button
              type="button"
              className="h-10 rounded-xl px-5"
              onClick={() => insert.mutate()}
              disabled={insert.isPending || selectedEvents.length === 0}
            >
              {insert.isPending
                ? 'Inserting…'
                : selectedEvents.length === 1
                  ? 'Insert 1 event'
                  : `Insert ${selectedEvents.length} events`}
            </Button>
          </DrawerFooter>
        </>
      ) : (
        <>
          <div className="flex min-h-0 grow flex-col gap-4 overflow-y-auto p-5">
            <Tabs value={mode} onValueChange={(value) => setMode(value as InputMode)}>
              <TabsList className="w-full">
                <TabsTrigger value="text" className="flex-1">
                  Describe it
                </TabsTrigger>
                <TabsTrigger value="image" className="flex-1">
                  Upload image
                </TabsTrigger>
              </TabsList>
            </Tabs>

            {mode === 'text' ? (
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="ai-event-prompt">What should be added?</Label>
                <Textarea
                  id="ai-event-prompt"
                  value={prompt}
                  onChange={(event) => setPrompt(event.target.value)}
                  placeholder="Dentist next Tuesday at 3pm, lunch with Sara on Friday at noon, and a team offsite all day next month on the 14th…"
                  rows={6}
                  autoFocus
                  className="glass-control min-h-32 rounded-xl border-glass-border-strong"
                />
                <p className="text-xs text-muted-foreground">
                  Include dates, times, locations, and attendees when you know them.
                </p>
              </div>
            ) : (
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="ai-event-image">Screenshot or photo</Label>
                <input
                  ref={fileInputRef}
                  id="ai-event-image"
                  type="file"
                  accept={ACCEPTED_IMAGE_TYPES.join(',')}
                  className="sr-only"
                  onChange={(event) => {
                    void selectImage(event.target.files?.[0])
                    event.target.value = ''
                  }}
                />
                {image ? (
                  <div className="relative overflow-hidden rounded-xl border border-glass-border-strong">
                    <img
                      src={image.dataUrl}
                      alt="Selected upload preview"
                      className="max-h-64 w-full object-contain"
                    />
                    <div className="flex items-center justify-between gap-2 border-t border-glass-border-strong bg-white/40 p-2 dark:bg-white/5">
                      <span className="truncate text-xs text-muted-foreground">
                        {image.file.name}
                      </span>
                      <div className="flex shrink-0 items-center gap-1">
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => fileInputRef.current?.click()}
                        >
                          Replace
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          aria-label="Remove image"
                          onClick={() => setImage(null)}
                        >
                          <X aria-hidden="true" />
                        </Button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={() => fileInputRef.current?.click()}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter' || event.key === ' ') {
                        event.preventDefault()
                        fileInputRef.current?.click()
                      }
                    }}
                    onDragOver={(event) => {
                      event.preventDefault()
                      setDragging(true)
                    }}
                    onDragLeave={() => setDragging(false)}
                    onDrop={handleDrop}
                    className={`flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed px-4 py-10 text-center transition-colors ${
                      isDragging
                        ? 'border-violet-500/70 bg-violet-500/10'
                        : 'border-glass-border-strong bg-white/20 hover:bg-white/40 dark:bg-white/5 dark:hover:bg-white/10'
                    }`}
                  >
                    <ImagePlus
                      className="size-6 text-violet-600 dark:text-violet-300"
                      aria-hidden="true"
                    />
                    <span className="text-sm font-medium">Drop an image here</span>
                    <span className="text-xs text-muted-foreground">
                      or click to browse · PNG, JPG, WEBP up to 10 MB
                    </span>
                  </div>
                )}
                <p className="text-xs text-muted-foreground">
                  Works well with flyers, schedules, chat screenshots, and photos of notices.
                </p>
              </div>
            )}

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="ai-event-time-zone">Time zone</Label>
              <Select value={timeZone} onValueChange={setTimeZone}>
                <SelectTrigger
                  id="ai-event-time-zone"
                  className="glass-control h-10 w-full rounded-xl border-glass-border-strong"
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
              <p className="text-xs text-muted-foreground">
                Used for events that don't state a zone. Defaults to your browser's time zone.
              </p>
            </div>
          </div>

          <Separator className="bg-white/60 dark:bg-white/10" />

          <DrawerFooter className="flex-row justify-end gap-2 p-5">
            <DrawerClose asChild>
              <Button
                type="button"
                variant="outline"
                className="glass h-10 rounded-xl px-4"
                disabled={generate.isPending}
              >
                Cancel
              </Button>
            </DrawerClose>
            <Button type="submit" className="h-10 rounded-xl px-5" disabled={generate.isPending}>
              <Sparkles aria-hidden="true" />
              {generate.isPending ? 'Generating…' : 'Generate events'}
            </Button>
          </DrawerFooter>
        </>
      )}
    </form>
  )
}
