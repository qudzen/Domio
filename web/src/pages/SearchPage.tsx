import { useQuery } from '@tanstack/react-query'
import { SearchX, SlidersHorizontal } from 'lucide-react'
import { useState } from 'react'
import { Calendar } from '@/components/ui/calendar'
import type { DateRange } from 'react-day-picker'
import { ru } from 'react-day-picker/locale/ru'
import { useSearchParams } from 'react-router-dom'
import { getAmenities, searchListings } from '../api/listings'
import type { ListingSearchParams } from '../api/listings'
import { ListingCard } from '../components/ListingCard'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/field'
import { Pagination } from '@/components/app-pagination'
import { Select } from '@/components/field'
import { Skeleton } from '@/components/ui/skeleton'
import { parseISODate, toISODate } from '../lib/date'

const SORT_LABELS: Record<string, string> = {
  newest: 'Сначала новые',
  price_asc: 'Цена: по возрастанию',
  price_desc: 'Цена: по убыванию',
  rating: 'По рейтингу',
}

export function SearchPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const amenitiesQuery = useQuery({ queryKey: ['amenities'], queryFn: getAmenities })

  const [city, setCity] = useState(searchParams.get('city') ?? '')
  const [guests, setGuests] = useState(searchParams.get('guests') ?? '')
  const [priceMin, setPriceMin] = useState(searchParams.get('priceMin') ?? '')
  const [priceMax, setPriceMax] = useState(searchParams.get('priceMax') ?? '')
  const [type, setType] = useState(searchParams.get('type') ?? '')
  const [range, setRange] = useState<DateRange | undefined>(() => {
    const checkIn = searchParams.get('checkIn')
    const checkOut = searchParams.get('checkOut')
    if (checkIn && checkOut) {
      return { from: parseISODate(checkIn), to: parseISODate(checkOut) }
    }
    return undefined
  })
  const [selectedAmenities, setSelectedAmenities] = useState<number[]>(() => {
    const raw = searchParams.get('amenities')
    return raw ? raw.split(',').map(Number) : []
  })

  const sort = searchParams.get('sort') ?? 'newest'
  const page = Number(searchParams.get('page') ?? '1')

  const params: ListingSearchParams = {
    city: searchParams.get('city') ?? undefined,
    checkIn: searchParams.get('checkIn') ?? undefined,
    checkOut: searchParams.get('checkOut') ?? undefined,
    guests: searchParams.get('guests')
      ? Number(searchParams.get('guests'))
      : undefined,
    priceMin: searchParams.get('priceMin')
      ? Number(searchParams.get('priceMin'))
      : undefined,
    priceMax: searchParams.get('priceMax')
      ? Number(searchParams.get('priceMax'))
      : undefined,
    type: searchParams.get('type') ?? undefined,
    amenities:
      (searchParams.get('amenities') ?? '')
        .split(',')
        .filter(Boolean)
        .map(Number) || undefined,
    sort: sort as ListingSearchParams['sort'],
    page,
    limit: 12,
  }

  if (params.amenities && params.amenities.length === 0) {
    params.amenities = undefined
  }

  const resultsQuery = useQuery({
    queryKey: ['search', searchParams.toString()],
    queryFn: () => searchListings(params),
  })

  const applyFilters = () => {
    const next = new URLSearchParams()
    if (city.trim()) next.set('city', city.trim())
    if (guests) next.set('guests', guests)
    if (priceMin) next.set('priceMin', priceMin)
    if (priceMax) next.set('priceMax', priceMax)
    if (type) next.set('type', type)
    if (range?.from) next.set('checkIn', toISODate(range.from))
    if (range?.to) next.set('checkOut', toISODate(range.to))
    if (selectedAmenities.length > 0) {
      next.set('amenities', selectedAmenities.join(','))
    }
    if (sort && sort !== 'newest') next.set('sort', sort)
    setSearchParams(next)
  }

  const resetFilters = () => {
    setCity('')
    setGuests('')
    setPriceMin('')
    setPriceMax('')
    setType('')
    setRange(undefined)
    setSelectedAmenities([])
    setSearchParams(new URLSearchParams())
  }

  const toggleAmenity = (id: number) => {
    setSelectedAmenities((current) =>
      current.includes(id)
        ? current.filter((item) => item !== id)
        : [...current, id],
    )
  }

  const changeSort = (value: string) => {
    const next = new URLSearchParams(searchParams)
    if (value === 'newest') {
      next.delete('sort')
    } else {
      next.set('sort', value)
    }
    next.delete('page')
    setSearchParams(next)
  }

  const changePage = (nextPage: number) => {
    const next = new URLSearchParams(searchParams)
    if (nextPage <= 1) {
      next.delete('page')
    } else {
      next.set('page', String(nextPage))
    }
    setSearchParams(next)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const total = resultsQuery.data?.total ?? 0
  const totalPages = Math.max(1, Math.ceil(total / (resultsQuery.data?.limit ?? 12)))

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-3xl font-semibold tracking-tight text-foreground">
          Поиск жилья
        </h1>
        <p className="text-sm text-muted-foreground">
          Подберите объект по городу, датам, гостям и удобствам.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
        <Card className="flex h-fit flex-col gap-4 p-5 lg:sticky lg:top-24">
          <div className="flex items-center gap-2 text-sm font-medium text-foreground">
            <SlidersHorizontal className="size-4 text-muted-foreground" />
            Фильтры
          </div>
          <Input
            label="Город"
            value={city}
            onChange={(event) => setCity(event.target.value)}
          />
          <div className="grid grid-cols-2 gap-2">
            <Input
              label="Цена от"
              type="number"
              value={priceMin}
              onChange={(event) => setPriceMin(event.target.value)}
            />
            <Input
              label="Цена до"
              type="number"
              value={priceMax}
              onChange={(event) => setPriceMax(event.target.value)}
            />
          </div>
          <Input
            label="Гостей"
            type="number"
            min={1}
            value={guests}
            onChange={(event) => setGuests(event.target.value)}
          />
          <Select
            label="Тип"
            value={type}
            onChange={(event) => setType(event.target.value)}
          >
            <option value="">Любой</option>
            <option value="apartment">Квартира</option>
            <option value="house">Дом</option>
            <option value="room">Комната</option>
          </Select>
          <div>
            <p className="mb-1 text-sm font-medium text-foreground/80">Даты</p>
            <Calendar
              mode="range"
              selected={range}
              onSelect={setRange}
              locale={ru}
              numberOfMonths={1}
            />
          </div>
          <div className="flex flex-col gap-1">
            <p className="text-sm font-medium text-foreground/80">Удобства</p>
            <div className="grid gap-1">
              {(amenitiesQuery.data ?? []).map((amenity) => (
                <label
                  key={amenity.id}
                  className="flex items-center gap-2 text-sm"
                >
                  <input
                    type="checkbox"
                    className="h-4 w-4 rounded border-border"
                    checked={selectedAmenities.includes(amenity.id)}
                    onChange={() => toggleAmenity(amenity.id)}
                  />
                  {amenity.name}
                </label>
              ))}
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button onClick={applyFilters}>Применить</Button>
            <Button variant="ghost" onClick={resetFilters}>
              Сбросить
            </Button>
          </div>
        </Card>

        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-sm text-muted-foreground">Найдено: {total}</span>
            <Select
              value={sort}
              onChange={(event) => changeSort(event.target.value)}
              className="w-56"
            >
              {Object.entries(SORT_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </Select>
          </div>

          {resultsQuery.isLoading ? (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {Array.from({ length: 6 }).map((_, index) => (
                <Skeleton key={index} className="h-64 w-full" />
              ))}
            </div>
          ) : resultsQuery.data?.items.length === 0 ? (
            <Card className="flex flex-col items-center gap-2 p-12 text-center">
              <SearchX className="size-8 text-muted-foreground" />
              <p className="font-medium text-foreground">Ничего не найдено</p>
              <p className="text-sm text-muted-foreground">
                Попробуйте изменить город, даты или цену.
              </p>
            </Card>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {resultsQuery.data?.items.map((listing) => (
                <ListingCard key={listing.id} listing={listing} />
              ))}
            </div>
          )}

          <Pagination page={page} totalPages={totalPages} onChange={changePage} />
        </div>
      </div>
    </div>
  )
}
