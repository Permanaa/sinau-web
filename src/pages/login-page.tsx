import { useLocation } from 'react-router'
import { LoginForm } from '@/components/login-form'
import { useAuth } from '@/lib/auth-context'

export function LoginPage() {
  const { signInWithGoogle, error } = useAuth()
  const location = useLocation()
  const from = (location.state as { from?: string } | null)?.from

  return (
    <div className="flex flex-1 items-center justify-center px-4 py-12">
      <LoginForm
        onSignIn={signInWithGoogle}
        error={error ?? (from ? 'Sign in to continue.' : null)}
      />
    </div>
  )
}
