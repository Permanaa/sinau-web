import { useSyncExternalStore } from 'react'

export type Theme = 'light' | 'dark' | 'system'

const STORAGE_KEY = 'sinau-theme'
const listeners = new Set<() => void>()

function readStoredTheme(): Theme {
  if (typeof window === 'undefined') return 'system'
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY)
    return stored === 'light' || stored === 'dark' ? stored : 'system'
  } catch {
    return 'system'
  }
}

let currentTheme: Theme = readStoredTheme()

/**
 * The theme is driven by classes on <html>: `.dark` forces dark and `.light`
 * opts out of the OS dark theme. Neither class means "follow the system".
 */
export function applyTheme(theme: Theme) {
  const root = document.documentElement
  root.classList.toggle('dark', theme === 'dark')
  root.classList.toggle('light', theme === 'light')
  root.style.colorScheme = theme === 'system' ? 'light dark' : theme
}

/** Applies the persisted theme before React renders to avoid a light flash. */
export function initTheme() {
  applyTheme(currentTheme)
}

export function setTheme(theme: Theme) {
  currentTheme = theme
  try {
    window.localStorage.setItem(STORAGE_KEY, theme)
  } catch {
    // Storage can be unavailable (private mode); the theme still applies for this session.
  }
  applyTheme(theme)
  listeners.forEach((listener) => listener())
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function useTheme() {
  const theme = useSyncExternalStore(
    subscribe,
    () => currentTheme,
    () => currentTheme,
  )

  return [theme, setTheme] as const
}
