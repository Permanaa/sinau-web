import { GraduationCap } from 'lucide-react'

function GoogleIcon() {
  return (
    <svg viewBox="0 0 48 48" className="h-5 w-5" aria-hidden="true">
      <path
        fill="#EA4335"
        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
      />
      <path
        fill="#4285F4"
        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
      />
      <path
        fill="#FBBC05"
        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
      />
      <path
        fill="#34A853"
        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
      />
    </svg>
  )
}

function App() {
  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden px-4 py-12">
      {/* Ambient background */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,var(--tw-gradient-stops))] from-violet-200/60 via-white to-white dark:from-violet-500/15 dark:via-slate-950 dark:to-slate-950"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-32 left-1/2 h-80 w-80 -translate-x-1/2 rounded-full bg-violet-400/30 blur-3xl dark:bg-violet-600/20"
      />

      <section className="relative w-full max-w-md rounded-2xl border border-slate-200/80 bg-white/90 p-8 shadow-xl shadow-slate-900/5 backdrop-blur sm:p-10 dark:border-slate-800 dark:bg-slate-900/80 dark:shadow-black/40">
        <div className="flex flex-col items-center text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-violet-500 to-fuchsia-500 text-white shadow-lg shadow-violet-500/30">
            <GraduationCap className="h-6 w-6" aria-hidden="true" />
          </div>

          <h1 className="mt-6 text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">
            Welcome back
          </h1>
          <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
            Sign in to continue to Sinau
          </p>
        </div>

        <button
          type="button"
          className="mt-8 flex w-full items-center justify-center gap-3 rounded-lg border border-slate-300 bg-white px-4 py-3 text-sm font-medium text-slate-700 transition hover:bg-slate-50 hover:shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-500 active:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700 dark:active:bg-slate-600"
        >
          <GoogleIcon />
          Continue with Google
        </button>

        <div className="mt-8 flex items-center gap-3">
          <span className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
          <span className="text-xs uppercase tracking-wider text-slate-400 dark:text-slate-500">
            Secure sign-in
          </span>
          <span className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
        </div>

        <p className="mt-6 text-center text-xs leading-relaxed text-slate-500 dark:text-slate-400">
          We only support Google accounts. By continuing you agree to our{' '}
          <a
            href="#"
            className="font-medium text-slate-700 underline decoration-slate-300 underline-offset-2 hover:text-violet-600 dark:text-slate-300 dark:decoration-slate-600 dark:hover:text-violet-400"
          >
            Terms
          </a>{' '}
          and{' '}
          <a
            href="#"
            className="font-medium text-slate-700 underline decoration-slate-300 underline-offset-2 hover:text-violet-600 dark:text-slate-300 dark:decoration-slate-600 dark:hover:text-violet-400"
          >
            Privacy Policy
          </a>
          .
        </p>
      </section>
    </main>
  )
}

export default App
