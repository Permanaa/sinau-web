import { Button } from "./ui/button";
import { LogOut } from 'lucide-react'
import { useNavigate } from 'react-router'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "./ui/dropdown-menu";
import { currentUser } from '@/lib/dashboard-data'

export default function ProfileDropdown({ align = "end" }: { align?: "center" | "start" | "end" }) {
  const navigate = useNavigate()

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="outline"
          size="icon-lg"
          className="rounded-full font-semibold"
          aria-label="Account menu"
        >
          {currentUser.initials}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align={align} className="w-60">
        <DropdownMenuLabel className="flex flex-col gap-0.5 px-2 py-2">
          <span className="text-sm font-medium text-foreground">{currentUser.name}</span>
          <span className="text-xs font-normal text-muted-foreground">
            {currentUser.email}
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
          onSelect={() => navigate('/')}
          className="gap-2.5 rounded-xl px-2.5 py-1.5"
        >
          <LogOut />
          Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
