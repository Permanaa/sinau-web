import { useState } from 'react'
import { Bell, Plus, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import type {
  EventReminders,
  ReminderMethod,
  ReminderOverride,
} from '@/lib/api/calendar-api'

export const DEFAULT_REMINDERS: EventReminders = {
  use_default: true,
  overrides: [],
}

const MAX_OVERRIDES = 5

type ReminderUnit = 'minutes' | 'hours' | 'days' | 'weeks'

const UNIT_MINUTES: Record<ReminderUnit, number> = {
  minutes: 1,
  hours: 60,
  days: 1440,
  weeks: 10080,
}

const UNIT_OPTIONS: { value: ReminderUnit; label: string }[] = [
  { value: 'minutes', label: 'Minutes' },
  { value: 'hours', label: 'Hours' },
  { value: 'days', label: 'Days' },
  { value: 'weeks', label: 'Weeks' },
]

function deriveUnit(minutes: number): ReminderUnit {
  if (minutes > 0 && minutes % UNIT_MINUTES.weeks === 0) return 'weeks'
  if (minutes > 0 && minutes % UNIT_MINUTES.days === 0) return 'days'
  if (minutes > 0 && minutes % UNIT_MINUTES.hours === 0) return 'hours'
  return 'minutes'
}

export function toReminderPayload(
  reminders: EventReminders | undefined,
): EventReminders | undefined {
  if (!reminders) return undefined

  if (reminders.use_default) {
    return { use_default: true, overrides: [] }
  }

  const seen = new Set<string>()
  const overrides: ReminderOverride[] = []

  for (const override of reminders.overrides) {
    if (override.method !== 'popup' && override.method !== 'email') continue
    if (!Number.isFinite(override.minutes) || override.minutes < 0) continue

    const key = `${override.method}:${override.minutes}`
    if (seen.has(key)) continue

    seen.add(key)
    overrides.push({ method: override.method, minutes: override.minutes })
    if (overrides.length >= MAX_OVERRIDES) break
  }

  if (overrides.length === 0) return undefined
  return { use_default: false, overrides }
}

function describeMinutes(minutes: number) {
  if (minutes === 0) return 'at start'

  if (minutes % 10080 === 0) {
    const weeks = minutes / 10080
    return `${weeks} week${weeks === 1 ? '' : 's'} before`
  }

  if (minutes % 1440 === 0) {
    const days = minutes / 1440
    return `${days} day${days === 1 ? '' : 's'} before`
  }

  if (minutes % 60 === 0) {
    const hours = minutes / 60
    return `${hours} hour${hours === 1 ? '' : 's'} before`
  }

  return `${minutes} min before`
}

export function describeReminders(reminders: EventReminders | undefined) {
  if (!reminders) return []

  if (reminders.use_default) return ['Google Calendar default reminders']

  return reminders.overrides.map((override) => {
    const method = override.method === 'popup' ? 'Popup' : 'Email'
    return `${method} ${describeMinutes(override.minutes)}`
  })
}

export function ReminderField({
  idPrefix,
  value,
  onChange,
}: {
  idPrefix: string
  value: EventReminders
  onChange: (value: EventReminders) => void
}) {
  const useDefault = value.use_default
  const overrides = value.overrides
  const switchId = `${idPrefix}-reminders-default`
  const [units, setUnits] = useState<ReminderUnit[]>(() =>
    overrides.map((override) => deriveUnit(override.minutes)),
  )

  function unitAt(index: number, minutes: number) {
    return units[index] ?? deriveUnit(minutes)
  }

  function setOverride(index: number, next: ReminderOverride) {
    onChange({
      use_default: false,
      overrides: overrides.map((item, itemIndex) => (itemIndex === index ? next : item)),
    })
  }

  function setAmount(index: number, rawValue: string, override: ReminderOverride) {
    const unit = unitAt(index, override.minutes)
    const amount = Math.floor(Number(rawValue))
    const safeAmount = Number.isFinite(amount) && amount >= 0 ? amount : 0
    setOverride(index, { ...override, minutes: safeAmount * UNIT_MINUTES[unit] })
  }

  function setUnit(index: number, nextUnit: ReminderUnit, override: ReminderOverride) {
    const currentUnit = unitAt(index, override.minutes)
    const currentAmount = Math.round(override.minutes / UNIT_MINUTES[currentUnit])
    setUnits((current) => {
      const next = [...current]
      next[index] = nextUnit
      return next
    })
    setOverride(index, { ...override, minutes: currentAmount * UNIT_MINUTES[nextUnit] })
  }

  function addOverride() {
    if (overrides.length >= MAX_OVERRIDES) return
    setUnits((current) => [...current, 'minutes'])
    onChange({
      use_default: false,
      overrides: [...overrides, { method: 'popup', minutes: 10 }],
    })
  }

  function removeOverride(index: number) {
    setUnits((current) => current.filter((_, itemIndex) => itemIndex !== index))
    onChange({
      use_default: false,
      overrides: overrides.filter((_, itemIndex) => itemIndex !== index),
    })
  }

  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex items-center justify-between gap-3">
        <Label htmlFor={switchId} className="flex cursor-pointer items-center gap-1.5 text-xs">
          <Bell className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
          Use Google Calendar default reminders
        </Label>
        <Switch
          id={switchId}
          checked={useDefault}
          onCheckedChange={(checked) => {
            if (checked) {
              setUnits([])
              onChange({ use_default: true, overrides: [] })
            } else {
              const nextOverrides: ReminderOverride[] =
                overrides.length > 0 ? overrides : [{ method: 'popup', minutes: 10 }]
              setUnits(nextOverrides.map((override) => deriveUnit(override.minutes)))
              onChange({ use_default: false, overrides: nextOverrides })
            }
          }}
        />
      </div>

      {!useDefault && (
        <>
          {overrides.length > 0 ? (
            <div className="flex flex-col gap-1.5">
              {overrides.map((override, index) => {
                const unit = unitAt(index, override.minutes)
                const amount = Math.round(override.minutes / UNIT_MINUTES[unit])

                return (
                  <div key={index} className="flex items-center gap-1.5">
                    <Select
                      value={override.method}
                      onValueChange={(method) =>
                        setOverride(index, {
                          ...override,
                          method: method as ReminderMethod,
                        })
                      }
                    >
                      <SelectTrigger
                        aria-label="Reminder method"
                        className="glass-control h-9 w-24 shrink-0 rounded-xl border-white/60 dark:border-white/15"
                      >
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent className="glass">
                        <SelectItem value="popup">Popup</SelectItem>
                        <SelectItem value="email">Email</SelectItem>
                      </SelectContent>
                    </Select>
                    <Input
                      type="number"
                      min={0}
                      step={1}
                      aria-label="Reminder time amount"
                      value={amount}
                      onChange={(event) => setAmount(index, event.target.value, override)}
                      className="glass-control h-9 min-w-0 flex-1 rounded-xl border-white/60 dark:border-white/15"
                    />
                    <Select
                      value={unit}
                      onValueChange={(nextUnit) =>
                        setUnit(index, nextUnit as ReminderUnit, override)
                      }
                    >
                      <SelectTrigger
                        aria-label="Reminder time unit"
                        className="glass-control h-9 w-24 shrink-0 rounded-xl border-white/60 dark:border-white/15"
                      >
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent className="glass">
                        {UNIT_OPTIONS.map((option) => (
                          <SelectItem key={option.value} value={option.value}>
                            {option.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      aria-label="Remove reminder"
                      onClick={() => removeOverride(index)}
                      className="shrink-0"
                    >
                      <X aria-hidden="true" />
                    </Button>
                  </div>
                )
              })}
            </div>
          ) : (
            <p className="text-xs text-muted-foreground">
              No custom reminders. Google Calendar default reminders will be used.
            </p>
          )}

          <div className="flex items-center justify-between gap-2">
            <p className="text-xs text-muted-foreground">
              Time before the start. 0 = at start time.
            </p>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={addOverride}
              disabled={overrides.length >= MAX_OVERRIDES}
              className="shrink-0"
            >
              <Plus aria-hidden="true" />
              Add reminder
            </Button>
          </div>
        </>
      )}
    </div>
  )
}
