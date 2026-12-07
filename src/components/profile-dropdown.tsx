import { Button } from "./ui/button";
import { LogOut } from 'lucide-react'
import { useNavigate } from 'react-router'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "./ui/dropdown-menu";
import { useAuth } from '@/lib/auth-context'

function getInitials(name: string, email: string) {
  const source = name.trim() || email.split('@')[0] || ''
  const parts = source.split(/\s+/).filter(Boolean)

  if (parts.length === 0) return '?'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()

  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
}

export default function ProfileDropdown({ align = "end" }: { align?: "center" | "start" | "end" }) {
  const navigate = useNavigate()
  const { user, signOut } = useAuth()

  const name = user?.name ?? 'Signed in'
  const email = user?.email ?? ''
  const initials = getInitials(name, email)

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="outline"
          size="icon-lg"
          className="rounded-full font-semibold"
          aria-label="Account menu"
        >
          {initials}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align={align} className="w-60">
        <DropdownMenuLabel className="flex flex-col gap-0.5 px-2 py-2">
          <span className="text-sm font-medium text-foreground">{name}</span>
          <span className="text-xs font-normal text-muted-foreground">
            {email}
          </span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        {/*<DropdownMenuItem className="gap-2.5 rounded-xl px-2.5 py-1.5">
          <User />
          Profile
        </DropdownMenuItem>
        <DropdownMenuItem className="gap-2.5 rounded-xl px-2.5 py-1.5">
          <Settings />
          Settings
        </DropdownMenuItem>
        <DropdownMenuSeparator />*/}
        <DropdownMenuItem
          variant="destructive"
          onSelect={() => {
            signOut()
            navigate('/')
          }}
          className="gap-2.5 rounded-xl px-2.5 py-1.5"
        >
          <LogOut />
          Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
