import {
  ArrowLeft,
  CalendarDays,
  LayoutDashboard,
  ScrollText,
  ShieldCheck,
  Users,
} from 'lucide-react'
import { Link, NavLink, Outlet } from 'react-router-dom'
import { cn } from '@/lib/utils'

const NAV_ITEMS = [
  { to: '/admin', label: 'Дашборд', icon: LayoutDashboard, end: true },
  { to: '/admin/listings', label: 'Модерация', icon: ShieldCheck, end: false },
  { to: '/admin/users', label: 'Пользователи', icon: Users, end: false },
  { to: '/admin/bookings', label: 'Брони', icon: CalendarDays, end: false },
  { to: '/admin/audit', label: 'Audit log', icon: ScrollText, end: false },
]

export function AdminLayout() {
  return (
    <div className="grid gap-6 lg:grid-cols-[240px_1fr]">
      <aside className="flex h-fit flex-col gap-1 rounded-2xl border border-border/60 bg-card p-3 shadow-sm lg:sticky lg:top-24">
        <Link
          to="/"
          className="mb-2 flex items-center gap-2 px-2 py-1 text-sm font-medium text-muted-foreground transition hover:text-foreground"
        >
          <ArrowLeft className="size-4" />
          На сайт
        </Link>
        <div className="mb-2 px-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          Админка
        </div>
        {NAV_ITEMS.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            className={({ isActive }) =>
              cn(
                'flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition',
                isActive
                  ? 'bg-accent text-accent-foreground'
                  : 'text-muted-foreground hover:bg-muted hover:text-foreground',
              )
            }
          >
            <item.icon className="size-4" />
            {item.label}
          </NavLink>
        ))}
      </aside>
      <section className="min-w-0">
        <Outlet />
      </section>
    </div>
  )
}
