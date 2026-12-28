import type { LucideIcon } from 'lucide-react'
import {
  CalendarDays,
  FileText,
  Layers,
  ListChecks,
} from 'lucide-react'

export type NavItem = {
  id: string
  label: string
  href: string
  icon: LucideIcon
  count?: number
}

export const navItems: NavItem[] = [
  { id: 'schedule', label: 'Schedule', href: '/dashboard', icon: CalendarDays },
  { id: 'summarize', label: 'Summarize', href: '/dashboard/summarize', icon: FileText },
  { id: 'flashcards', label: 'Flashcards', href: '/dashboard/flashcards', icon: Layers },
  { id: 'quiz', label: 'Quiz', href: '/dashboard/quiz', icon: ListChecks },
]
