import type { LucideIcon } from 'lucide-react'
import {
  CalendarDays,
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
]
