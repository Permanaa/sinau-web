import type * as React from 'react'
import { GraduationCap } from 'lucide-react'
import { cn } from '@/lib/utils'

/** Brand tile used wherever the product mark appears. */
export function BrandMark({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      className={cn(
        'relative flex size-12 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-500 to-fuchsia-500 text-white ring-1 ring-white/50',
        'shadow-[inset_0_1px_0_0_rgba(255,255,255,0.6),inset_0_-8px_16px_-8px_rgba(76,29,149,0.8),0_12px_28px_-12px_rgba(124,58,237,0.9)]',
        className,
      )}
      {...props}
    >
      <GraduationCap className="size-6" aria-hidden="true" />
    </div>
  )
}
