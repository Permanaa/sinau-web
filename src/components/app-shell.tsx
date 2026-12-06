import type * as React from 'react'
import { LiquidBackground } from '@/components/liquid-background'
import { cn } from '@/lib/utils'

/**
 * Root layout for every screen: paints the theme canvas and mounts the
 * drifting color field that glass surfaces refract.
 */
export function AppShell({ className, children, ...props }: React.ComponentProps<'main'>) {
  return (
    <main
      className={cn(
        'relative isolate flex min-h-svh flex-col bg-canvas text-foreground',
        className,
      )}
      {...props}
    >
      <LiquidBackground />
      {children}
    </main>
  )
}
