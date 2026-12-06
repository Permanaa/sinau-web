import { AppShell } from '@/components/app-shell'
import { LoginForm } from '@/components/login-form'

function App() {
  return (
    <AppShell className="items-center justify-center overflow-hidden px-4 py-12">
      <LoginForm />
    </AppShell>
  )
}

export default App
