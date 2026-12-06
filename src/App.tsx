import { LoginForm } from '@/components/login-form'

function App() {
  return (
    <main className="relative flex min-h-svh items-center justify-center overflow-hidden px-4 py-12">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-b from-violet-100/70 via-background to-background dark:from-violet-500/10"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-32 left-1/2 size-80 -translate-x-1/2 rounded-full bg-violet-400/30 blur-3xl dark:bg-violet-600/20"
      />

      <LoginForm className="relative" />
    </main>
  )
}

export default App
