import { CardTitle } from '@/components/ui/card'
import { CalendarDays } from 'lucide-react'

export default function SchedulePage() {
  return (
    <div className="[--card-spacing:--spacing(8)]">
      <div className="glass-control flex size-11 items-center justify-center rounded-2xl border border-white/70 dark:border-white/20">
        <CalendarDays className="size-5 text-violet-600 dark:text-violet-300" aria-hidden="true" />
      </div>
      <CardTitle className="mt-3 text-lg">Schedule is coming next</CardTitle>
    </div>
  )
}
