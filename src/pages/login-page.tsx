import { useNavigate } from 'react-router'
import { LoginForm } from '@/components/login-form'

export function LoginPage() {
  const navigate = useNavigate()

  return (
    <div className="flex flex-1 items-center justify-center px-4 py-12">
      <LoginForm onSignIn={() => navigate('/dashboard')} />
    </div>
  )
}
