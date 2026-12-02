import { useQuery } from '@tanstack/react-query'
import { getAdminStats } from '../../api/admin'
import { Card } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'

function Bars({ data }: { data: Record<string, number> }) {
  const max = Math.max(1, ...Object.values(data))
  return (
    <div className="flex flex-col gap-2">
      {Object.entries(data).map(([label, value]) => (
        <div key={label} className="flex items-center gap-3 text-sm">
          <span className="w-32 shrink-0 text-muted-foreground">{label}</span>
          <div className="h-3 flex-1 rounded-full bg-muted">
            <div
              className="h-3 rounded-full bg-accent0"
              style={{ width: `${Math.round((value / max) * 100)}%` }}
            />
          </div>
          <span className="w-8 text-right font-medium text-foreground/80">
            {value}
          </span>
        </div>
      ))}
    </div>
  )
}

export function AdminDashboardPage() {
  const statsQuery = useQuery({ queryKey: ['admin-stats'], queryFn: getAdminStats })

  if (statsQuery.isLoading) {
    return <Skeleton className="h-96 w-full" />
  }
  const stats = statsQuery.data
  if (!stats) return null

  const daysMax = Math.max(1, ...stats.bookingsByDay.map((item) => item.count))

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-3xl font-semibold tracking-tight text-foreground">Дашборд</h1>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <p className="text-sm text-muted-foreground">Пользователи</p>
          <p className="text-2xl font-semibold tracking-tight text-foreground">{stats.users}</p>
        </Card>
        <Card>
          <p className="text-sm text-muted-foreground">Опубликовано</p>
          <p className="text-2xl font-semibold tracking-tight text-foreground">
            {stats.listingsByStatus.PUBLISHED ?? 0}
          </p>
        </Card>
        <Card>
          <p className="text-sm text-muted-foreground">На модерации</p>
          <p className="text-2xl font-semibold tracking-tight text-foreground">
            {stats.listingsByStatus.PENDING ?? 0}
          </p>
        </Card>
        <Card>
          <p className="text-sm text-muted-foreground">Брони подтверждены</p>
          <p className="text-2xl font-semibold tracking-tight text-foreground">
            {stats.bookingsByStatus.CONFIRMED ?? 0}
          </p>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="flex flex-col gap-3">
          <h2 className="text-lg font-semibold text-foreground">
            Объекты по статусам
          </h2>
          <Bars data={stats.listingsByStatus} />
        </Card>
        <Card className="flex flex-col gap-3">
          <h2 className="text-lg font-semibold text-foreground">
            Брони по статусам
          </h2>
          <Bars data={stats.bookingsByStatus} />
        </Card>
      </div>

      <Card className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold text-foreground">
          Брони по дням (30 дней)
        </h2>
        {stats.bookingsByDay.length === 0 ? (
          <p className="text-sm text-muted-foreground">Нет данных.</p>
        ) : (
          <div className="flex items-end gap-1 overflow-x-auto">
            {stats.bookingsByDay.map((item) => (
              <div
                key={item.day}
                className="flex min-w-6 flex-col items-center gap-1"
                title={`${item.day}: ${item.count}`}
              >
                <div
                  className="w-5 rounded-t bg-primary/60"
                  style={{
                    height: `${Math.max(4, Math.round((item.count / daysMax) * 120))}px`,
                  }}
                />
                <span className="rotate-45 text-[10px] text-muted-foreground/70">
                  {item.day.slice(5)}
                </span>
              </div>
            ))}
          </div>
        )}
      </Card>

      <Card className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold text-foreground">
          Топ городов по броням
        </h2>
        {stats.topCities.length === 0 ? (
          <p className="text-sm text-muted-foreground">Нет данных.</p>
        ) : (
          <ul className="flex flex-col gap-1 text-sm">
            {stats.topCities.map((item) => (
              <li key={item.city} className="flex justify-between">
                <span className="text-foreground/80">{item.city}</span>
                <span className="font-medium text-foreground">{item.count}</span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  )
}
