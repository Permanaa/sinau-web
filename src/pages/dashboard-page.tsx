import { Menu } from 'lucide-react'
import { Link, NavLink, Outlet, useLocation } from 'react-router'
import { BrandMark } from '@/components/brand-mark'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { navItems } from '@/lib/dashboard-data'
import { cn } from '@/lib/utils'
import ProfileDropdown from '@/components/profile-dropdown'

function NavList() {
  return (
    <ul className="flex flex-col gap-1">
      {navItems.map((item) => {
        const Icon = item.icon

        return (
          <li key={item.id}>
            <NavLink
              to={item.href}
              end
              className={({ isActive }) =>
                cn(
                  'flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-sm font-medium transition-colors',
                  isActive
                    ? 'glass-control border border-white/70 text-foreground dark:border-white/20'
                    : 'text-muted-foreground hover:bg-white/50 hover:text-foreground dark:hover:bg-white/10',
                )
              }
            >
              {({ isActive }) => (
                <>
                  <Icon
                    aria-hidden="true"
                    className={cn(
                      'size-4 shrink-0',
                      isActive && 'text-violet-600 dark:text-violet-300',
                    )}
                  />
                  <span className="flex-1 text-left">{item.label}</span>
                  {item.count ? (
                    <span className="rounded-full bg-violet-500/15 px-1.5 py-0.5 text-[0.65rem] font-semibold text-violet-700 dark:bg-violet-400/20 dark:text-violet-200">
                      {item.count}
                    </span>
                  ) : null}
                </>
              )}
            </NavLink>
          </li>
        )
      })}
    </ul>
  )
}

export function DashboardPage() {
  const { pathname } = useLocation()
  const activeItem = navItems.find((item) => item.href === pathname) ?? navItems[0]

  return (
    <div className="flex flex-1 gap-8 p-4">
      <aside className="sticky top-4 hidden h-[calc(100svh-2rem)] w-64 shrink-0 flex-col rounded-[28px] p-3 lg:flex">
        <Link to="/dashboard" className="flex items-center gap-2.5 rounded-xl px-2 py-1.5">
          <BrandMark className="size-9 rounded-xl" />
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold tracking-tight">Sinau</p>
            <p className="truncate text-xs text-muted-foreground">Learning workspace</p>
          </div>
        </Link>

        <nav aria-label="Main" className="mt-4 flex-1 overflow-y-auto pr-1">
          <p className="px-3 pb-2 text-[0.65rem] font-semibold tracking-wider text-muted-foreground uppercase">
            Workspace
          </p>
          <NavList />
        </nav>

        <ProfileDropdown align="start" />
      </aside>

      <div className="flex min-w-0 flex-1 flex-col gap-4">
        <header className="lg:hidden glass flex items-center gap-2 rounded-[24px] px-3 py-2.5 sm:gap-3 sm:px-4">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="icon-lg" className="lg:hidden" aria-label="Open menu">
                <Menu />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-64">
              <DropdownMenuLabel>Menu</DropdownMenuLabel>
              {navItems.map((item) => {
                const Icon = item.icon
                const active = item.href === pathname

                return (
                  <DropdownMenuItem key={item.id} asChild>
                    <NavLink
                      to={item.href}
                      end
                      className={cn(
                        'gap-2.5 rounded-xl px-2.5 py-2',
                        active && 'bg-white/70 dark:bg-white/15',
                      )}
                    >
                      <Icon />
                      <span>{item.label}</span>
                      {active ? (
                        <span className="ml-auto text-[0.65rem] text-muted-foreground">
                          Current
                        </span>
                      ) : null}
                    </NavLink>
                  </DropdownMenuItem>
                )
              })}
            </DropdownMenuContent>
          </DropdownMenu>

          <div className="min-w-0 flex-1">
            <h1 className="truncate text-base font-semibold tracking-tight sm:text-lg">
              {activeItem.label}
            </h1>
          </div>

          <ProfileDropdown />
        </header>

        <section className="flex flex-1 flex-col lg:p-3">
          <Outlet />
        </section>
      </div>
    </div>
  )
}
