import { cn } from '@/lib/utils'

/**
 * The drifting color field the glass surfaces sit on.
 * Mount once per page (AppShell already does this); it fills the nearest
 * positioned ancestor and never intercepts pointer events.
 */
export function LiquidBackground({ className }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        'pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-purple-100 dark:bg-background',
        className,
      )}
    >
      <div className="absolute inset-0 bg-[radial-gradient(120%_100%_at_50%_-10%,#efe8fc_0%,transparent_55%)] dark:bg-[radial-gradient(120%_100%_at_50%_-10%,#241b36_0%,transparent_55%)]" />

      <div className="animate-drift-c absolute -top-40 right-20 size-70 rounded-full bg-fuchsia-300/50 blur-[120px] motion-reduce:animate-none dark:bg-fuchsia-600/40" />
      <div className="animate-drift-a absolute -top-40 left-[10%] size-112 rounded-full bg-violet-400/45 blur-[100px] motion-reduce:animate-none dark:bg-violet-600/35" />
      <div className="animate-drift-b absolute top-1/4 -right-28 size-112 rounded-full bg-sky-300/55 blur-[110px] motion-reduce:animate-none dark:bg-sky-500/25" />
      <div className="animate-drift-c absolute -bottom-80 left-1/4 size-112 rounded-full bg-fuchsia-300/50 blur-[120px] motion-reduce:animate-none dark:bg-fuchsia-600/20" />
      <div className="animate-drift-b absolute top-[55%] -left-24 size-112 rounded-full bg-indigo-300/40 blur-[90px] motion-reduce:animate-none dark:bg-indigo-500/20" />

      <div className="liquid-grain absolute inset-0 opacity-[0.05] mix-blend-overlay" />
    </div>
  )
}
