import { useQuery } from '@tanstack/react-query'
import { CalendarDays, MapPin, Search, Users } from 'lucide-react'
import { useState } from 'react'
import type { DateRange } from 'react-day-picker'
import { ru } from 'react-day-picker/locale/ru'
import { Link, useNavigate } from 'react-router-dom'
import { searchListings } from '@/api/listings'
import { ListingCard } from '@/components/ListingCard'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
} from '@/components/ui/card'
import { Calendar } from '@/components/ui/calendar'
import { Input } from '@/components/field'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover'
import { Skeleton } from '@/components/ui/skeleton'
import { formatDate, toISODate } from '@/lib/date'

export function HomePage() {
  const navigate = useNavigate()
  const [city, setCity] = useState('')
  const [guests, setGuests] = useState('')
  const [range, setRange] = useState<DateRange | undefined>()

  const freshQuery = useQuery({
    queryKey: ['home-listings'],
    queryFn: () => searchListings({ sort: 'newest', limit: 6 }),
  })

  const handleSearch = () => {
    const params = new URLSearchParams()
    if (city.trim()) params.set('city', city.trim())
    if (guests) params.set('guests', guests)
    if (range?.from) params.set('checkIn', toISODate(range.from))
    if (range?.to) params.set('checkOut', toISODate(range.to))
    navigate(`/search?${params.toString()}`)
  }

  const dateLabel =
    range?.from && range?.to
      ? `${formatDate(toISODate(range.from))} — ${formatDate(toISODate(range.to))}`
      : 'Выберите даты'

  return (
    <div className="flex flex-col gap-14">
      <section className="relative overflow-hidden rounded-3xl border border-border/60 bg-accent/50 px-6 py-12 sm:px-10 sm:py-16">
        <div className="pointer-events-none absolute -right-16 -top-16 size-64 rounded-full bg-primary/10 blur-3xl" />
        <div className="relative flex max-w-2xl flex-col gap-3">
          <span className="w-fit rounded-full bg-background/70 px-3 py-1 text-xs font-medium text-accent-foreground">
            Посуточная аренда
          </span>
          <h1 className="text-4xl font-semibold tracking-tight text-foreground sm:text-5xl">
            Найдите жильё для поездки
          </h1>
          <p className="text-base text-muted-foreground sm:text-lg">
            Светлые квартиры, дома и комнаты в городах России — без посредников
            и лишних шагов.
          </p>
        </div>

        <Card className="relative mt-8 max-w-4xl border-border/60 bg-background/95 p-0 shadow-lg backdrop-blur">
          <CardContent className="grid gap-3 p-4 sm:grid-cols-[1.2fr_1fr_1.2fr_auto] sm:items-end">
            <Input
              label="Город"
              placeholder="Москва"
              value={city}
              onChange={(event) => setCity(event.target.value)}
              className="h-10"
            />
            <Input
              label="Гостей"
              type="number"
              min={1}
              placeholder="2"
              value={guests}
              onChange={(event) => setGuests(event.target.value)}
              className="h-10"
            />
            <div className="grid gap-1.5">
              <span className="text-sm font-medium text-foreground">Даты</span>
              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    className="h-10 justify-start font-normal"
                  >
                    <CalendarDays className="size-4 text-muted-foreground" />
                    {dateLabel}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <Calendar
                    mode="range"
                    selected={range}
                    onSelect={setRange}
                    locale={ru}
                    numberOfMonths={1}
                  />
                </PopoverContent>
              </Popover>
            </div>
            <Button className="h-10" onClick={handleSearch}>
              <Search className="size-4" />
              Найти
            </Button>
          </CardContent>
        </Card>
      </section>

      <section className="flex flex-col gap-5">
        <div className="flex items-end justify-between gap-3">
          <div>
            <h2 className="text-2xl font-semibold tracking-tight text-foreground">
              Свежие объекты
            </h2>
            <p className="text-sm text-muted-foreground">
              Недавно опубликованные варианты для поездки.
            </p>
          </div>
          <Button asChild variant="ghost" size="sm">
            <Link to="/search">Все объекты</Link>
          </Button>
        </div>

        {freshQuery.isLoading ? (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, index) => (
              <Skeleton key={index} className="h-72 w-full rounded-2xl" />
            ))}
          </div>
        ) : (freshQuery.data?.items.length ?? 0) === 0 ? (
          <Card className="flex flex-col items-center gap-2 p-10 text-center">
            <MapPin className="size-8 text-muted-foreground" />
            <p className="font-medium text-foreground">Пока нет объектов</p>
            <p className="text-sm text-muted-foreground">
              Как только хозяева опубликуют жильё, оно появится здесь.
            </p>
          </Card>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {freshQuery.data?.items.map((listing) => (
              <ListingCard key={listing.id} listing={listing} />
            ))}
          </div>
        )}
      </section>

      <section className="grid gap-5 sm:grid-cols-3">
        {[
          {
            icon: Search,
            title: 'Удобный поиск',
            text: 'Фильтры по городу, датам, гостям и удобствам.',
          },
          {
            icon: CalendarDays,
            title: 'Честные даты',
            text: 'Занятые дни отключаются в календаре.',
          },
          {
            icon: Users,
            title: 'Хозяева рядом',
            text: 'Прямое подтверждение брони без посредников.',
          },
        ].map((item) => (
          <Card key={item.title} className="gap-3 p-5">
            <span className="grid size-10 place-items-center rounded-xl bg-accent text-accent-foreground">
              <item.icon className="size-5" />
            </span>
            <div className="flex flex-col gap-1">
              <span className="font-semibold text-foreground">{item.title}</span>
              <span className="text-sm text-muted-foreground">{item.text}</span>
            </div>
          </Card>
        ))}
      </section>
    </div>
  )
}
