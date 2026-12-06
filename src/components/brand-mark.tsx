import type * as React from 'react'
import { GraduationCap } from 'lucide-react'
import { cn } from '@/lib/utils'

/** Brand tile used wherever the product mark appears. */
export function BrandMark({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      className={cn(
        'flex size-12 items-center justify-center rounded-xl bg-gradient-to-br from-violet-500 to-fuchsia-500 text-white shadow-lg shadow-violet-500/30',
        className,
      )}
      {...props}
    >
      <GraduationCap className="size-6" aria-hidden="true" />
    </div>
  )
}
