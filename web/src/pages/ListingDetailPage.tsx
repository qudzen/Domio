import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Calendar } from '@/components/ui/calendar'
import type { DateRange } from 'react-day-picker'
import { ru } from 'react-day-picker/locale/ru'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Star } from 'lucide-react'
import { toast } from 'sonner'
import { assetUrl } from '../api/client'
import { createBooking } from '../api/bookings'
import { getApiErrorMessage } from '../api/errors'
import { getAvailability, getListing } from '../api/listings'
import { getListingReviews } from '../api/reviews'
import type { Availability, Listing } from '../api/types'
import { useAuth } from '../auth/useAuth'
import { FavoriteButton } from '../components/FavoriteButton'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/field'
import { Pagination } from '@/components/app-pagination'
import { Skeleton } from '@/components/ui/skeleton'
import {
  formatDate,
  nightsBetween,
  parseISODate,
  toISODate,
} from '../lib/date'
import { formatPrice, formatRating } from '../lib/format'

const TYPE_LABELS: Record<string, string> = {
  apartment: 'Квартира',
  house: 'Дом',
  room: 'Комната',
}

export function ListingDetailPage() {
  const params = useParams()
  const listingId = Number(params.id)

  const listingQuery = useQuery({
    queryKey: ['listing', listingId],
    queryFn: () => getListing(listingId),
    enabled: Number.isFinite(listingId),
  })
  const availabilityQuery = useQuery({
    queryKey: ['availability', listingId],
    queryFn: () => getAvailability(listingId),
    enabled: Number.isFinite(listingId),
  })

  if (listingQuery.isLoading) {
    return <Skeleton className="h-96 w-full" />
  }
  if (listingQuery.isError || !listingQuery.data) {
    return (
      <Card className="text-center text-muted-foreground">
        Объект не найден или недоступен.
      </Card>
    )
  }

  const listing = listingQuery.data

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-3xl font-semibold tracking-tight text-foreground">
              {listing.title}
            </h1>
            <p className="text-muted-foreground">
              {listing.city}, {listing.address}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant="info">
              {TYPE_LABELS[listing.type] ?? listing.type}
            </Badge>
            <FavoriteButton listingId={listing.id} className="shadow-md" />
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-4 text-sm text-muted-foreground">
          <span className="flex items-center gap-1 text-amber-500">
            <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
            {formatRating(listing.ratingAvg)} ({listing.ratingCount} отзывов)
          </span>
          <span>до {listing.maxGuests} гостей</span>
          <span>{listing.rooms} комн.</span>
          <span>заезд с {listing.checkInTime}</span>
          <span>выезд до {listing.checkOutTime}</span>
        </div>
      </div>

      <Gallery listing={listing} />

      <div className="grid gap-8 lg:grid-cols-3">
        <div className="flex flex-col gap-6 lg:col-span-2">
          <Card className="flex flex-col gap-3">
            <h2 className="text-lg font-semibold text-foreground">Описание</h2>
            <p className="whitespace-pre-line text-foreground/80">
              {listing.description}
            </p>
            {listing.rules ? (
              <>
                <h3 className="font-semibold text-foreground">Правила</h3>
                <p className="whitespace-pre-line text-foreground/80">
                  {listing.rules}
                </p>
              </>
            ) : null}
            <p className="text-sm text-muted-foreground">
              Хозяин: {listing.host?.name ?? '—'}
            </p>
          </Card>

          <Card className="flex flex-col gap-3">
            <h2 className="text-lg font-semibold text-foreground">Удобства</h2>
            <div className="flex flex-wrap gap-2">
              {listing.amenities.length > 0 ? (
                listing.amenities.map((amenity) => (
                  <Badge key={amenity.id} variant="secondary">
                    {amenity.name}
                  </Badge>
                ))
              ) : (
                <span className="text-sm text-muted-foreground">
                  Удобства не указаны
                </span>
              )}
            </div>
          </Card>

          <ReviewsSection listingId={listing.id} />
        </div>

        <div className="lg:col-span-1">
          <div className="sticky top-24">
            <BookingForm
              listing={listing}
              availability={availabilityQuery.data}
            />
          </div>
        </div>
      </div>
    </div>
  )
}

function Gallery({ listing }: { listing: Listing }) {
  const photos = listing.photos
  if (photos.length === 0) {
    return (
      <div className="flex h-64 items-center justify-center rounded-xl bg-muted text-muted-foreground/70">
        Нет фотографий
      </div>
    )
  }

  return (
    <div className="grid gap-2 sm:grid-cols-4">
      <div className="sm:col-span-2 sm:row-span-2">
        <img
          src={assetUrl(photos[0].url)}
          alt={listing.title}
          className="h-64 w-full rounded-xl object-cover sm:h-full"
        />
      </div>
      {photos.slice(1, 5).map((photo) => (
        <img
          key={photo.id}
          src={assetUrl(photo.url)}
          alt={listing.title}
          className="hidden h-32 w-full rounded-xl object-cover sm:block"
        />
      ))}
    </div>
  )
}

function BookingForm({
  listing,
  availability,
}: {
  listing: Listing
  availability?: Availability
}) {
  const { user } = useAuth()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [range, setRange] = useState<DateRange | undefined>()
  const [guests, setGuests] = useState(1)

  const ranges = availability?.ranges ?? []
  const today = new Date()
  today.setHours(0, 0, 0, 0)

  const isPast = (date: Date) => date < today
  const isBusy = (date: Date) =>
    ranges.some((item) => {
      const from = parseISODate(item.from)
      const to = parseISODate(item.to)
      const day = new Date(date.getFullYear(), date.getMonth(), date.getDate())
      return day >= from && day < to
    })

  const checkIn = range?.from ? toISODate(range.from) : ''
  const checkOut = range?.to ? toISODate(range.to) : ''
  const nights = checkIn && checkOut ? nightsBetween(checkIn, checkOut) : 0
  const estimate = nights * listing.pricePerNight
  const isOwn = user?.id === listing.hostId

  const bookingMutation = useMutation({
    mutationFn: () =>
      createBooking({
        listingId: listing.id,
        checkIn,
        checkOut,
        guestsCount: guests,
      }),
    onSuccess: (booking) => {
      toast.success(`Бронь создана на ${formatPrice(booking.totalPrice)}`)
      setRange(undefined)
      void queryClient.invalidateQueries({
        queryKey: ['availability', listing.id],
      })
      void queryClient.invalidateQueries({ queryKey: ['my-bookings'] })
    },
    onError: (error) => {
      toast.error(getApiErrorMessage(error, 'Не удалось создать бронь'))
    },
  })

  const handleBook = () => {
    if (!user) {
      navigate('/login')
      return
    }
    bookingMutation.mutate()
  }

  return (
    <Card className="flex flex-col gap-4 p-5">
      <div className="flex items-end justify-between gap-2">
        <span className="text-2xl font-semibold tracking-tight text-foreground">
          {formatPrice(listing.pricePerNight)}
          <span className="text-sm font-normal text-muted-foreground">
            {' '}
            / ночь
          </span>
        </span>
        <span className="flex items-center gap-1 text-sm text-muted-foreground">
          <Star className="size-4 fill-primary text-primary" />
          {formatRating(listing.ratingAvg)}
        </span>
      </div>
      <h2 className="text-base font-semibold text-foreground">Выберите даты</h2>
      <div className="rdp-compact">
        <Calendar
          mode="range"
          selected={range}
          onSelect={setRange}
          disabled={[isPast, isBusy]}
          locale={ru}
          numberOfMonths={1}
        />
      </div>
      <Input
        label={`Гостей (макс. ${listing.maxGuests})`}
        type="number"
        min={1}
        max={listing.maxGuests}
        value={guests}
        onChange={(event) => setGuests(Number(event.target.value))}
      />
      {nights > 0 ? (
        <div className="flex items-center justify-between text-sm text-muted-foreground">
          <span>
            {nights} ноч. · {formatDate(checkIn)} — {formatDate(checkOut)}
          </span>
          <span className="font-semibold text-foreground">
            {formatPrice(estimate)}
          </span>
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">
          Выберите диапазон дат на календаре.
        </p>
      )}
      {isOwn ? (
        <p className="text-sm text-muted-foreground">
          Это ваш объект — бронирование недоступно.
        </p>
      ) : (
        <Button
          onClick={handleBook}
          disabled={
            bookingMutation.isPending ||
            nights <= 0 ||
            guests < 1 ||
            guests > listing.maxGuests
          }
        >
          {bookingMutation.isPending ? 'Отправка...' : 'Забронировать'}
        </Button>
      )}
      <p className="text-xs text-muted-foreground">
        Итоговая стоимость рассчитывается сервером при создании брони.
      </p>
    </Card>
  )
}

function ReviewsSection({ listingId }: { listingId: number }) {
  const [page, setPage] = useState(1)
  const reviewsQuery = useQuery({
    queryKey: ['reviews', listingId, page],
    queryFn: () => getListingReviews(listingId, page, 10),
  })

  if (reviewsQuery.isLoading) {
    return <Skeleton className="h-32 w-full" />
  }

  const data = reviewsQuery.data
  if (!data) return null
  const totalPages = Math.max(1, Math.ceil(data.total / data.limit))

  return (
    <Card className="flex flex-col gap-4">
      <h2 className="text-lg font-semibold text-foreground">
        Отзывы ({data.total})
      </h2>
      {data.items.length === 0 ? (
        <p className="text-sm text-muted-foreground">Пока нет отзывов.</p>
      ) : (
        <div className="flex flex-col divide-y divide-border">
          {data.items.map((review) => (
            <div key={review.id} className="flex flex-col gap-1 py-3">
              <div className="flex items-center justify-between">
                <span className="font-medium text-foreground">
                  {review.author?.name ?? 'Гость'}
                </span>
                <span className="flex items-center gap-1 text-amber-500">
                  <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
                  {review.rating}
                </span>
              </div>
              <p className="text-foreground/80">{review.text}</p>
              <span className="text-xs text-muted-foreground/70">
                {new Date(review.createdAt).toLocaleDateString('ru-RU')}
              </span>
            </div>
          ))}
        </div>
      )}
      <Pagination page={page} totalPages={totalPages} onChange={setPage} />
      <Link
        to="/search"
        className="text-sm font-medium text-primary hover:underline"
      >
        ← Вернуться к поиску
      </Link>
    </Card>
  )
}
