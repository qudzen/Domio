import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import { cancelBooking, getMyBookings } from '../api/bookings'
import { assetUrl } from '../api/client'
import { getApiErrorMessage } from '../api/errors'
import { createReview } from '../api/reviews'
import type { Booking } from '../api/types'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Modal } from '@/components/app-modal'
import { Select } from '@/components/field'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Textarea } from '@/components/field'
import { formatDate, todayISO } from '../lib/date'
import { formatPrice } from '../lib/format'
import {
  BOOKING_STATUS_LABELS,
  BOOKING_STATUS_VARIANTS,
} from '../lib/status'

type Tab = 'upcoming' | 'completed' | 'cancelled'

const TABS: { key: Tab; label: string }[] = [
  { key: 'upcoming', label: 'Предстоящие' },
  { key: 'completed', label: 'Завершённые' },
  { key: 'cancelled', label: 'Отменённые' },
]

export function TripsPage() {
  const [tab, setTab] = useState<Tab>('upcoming')
  const [reviewBooking, setReviewBooking] = useState<Booking | null>(null)

  const bookingsQuery = useQuery({
    queryKey: ['my-bookings'],
    queryFn: () => getMyBookings(),
  })

  const bookings = bookingsQuery.data ?? []
  const today = todayISO()
  const upcoming = bookings.filter(
    (booking) =>
      (booking.status === 'PENDING' || booking.status === 'CONFIRMED') &&
      booking.checkOut >= today,
  )
  const completed = bookings.filter(
    (booking) =>
      booking.status === 'CONFIRMED' && booking.checkOut < today,
  )
  const cancelled = bookings.filter(
    (booking) =>
      booking.status === 'CANCELLED' || booking.status === 'REJECTED',
  )

  const visible =
    tab === 'upcoming' ? upcoming : tab === 'completed' ? completed : cancelled

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-3xl font-semibold tracking-tight text-foreground">
          Мои поездки
        </h1>
        <p className="text-sm text-muted-foreground">
          Брони, которые ждут подтверждения, уже прошли или были отменены.
        </p>
      </div>

      <Tabs value={tab} onValueChange={(value) => setTab(value as Tab)}>
        <TabsList>
          {TABS.map((item) => (
            <TabsTrigger key={item.key} value={item.key}>
              {item.label}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      {bookingsQuery.isLoading ? (
        <div className="flex flex-col gap-3">
          <Skeleton className="h-32 w-full" />
          <Skeleton className="h-32 w-full" />
        </div>
      ) : visible.length === 0 ? (
        <Card className="text-muted-foreground">Здесь пока пусто.</Card>
      ) : (
        <div className="flex flex-col gap-4">
          {visible.map((booking) => (
            <TripRow
              key={booking.id}
              booking={booking}
              onReview={() => setReviewBooking(booking)}
            />
          ))}
        </div>
      )}

      <ReviewModal
        booking={reviewBooking}
        onClose={() => setReviewBooking(null)}
      />
    </div>
  )
}

function TripRow({
  booking,
  onReview,
}: {
  booking: Booking
  onReview: () => void
}) {
  const queryClient = useQueryClient()

  const cancelMutation = useMutation({
    mutationFn: () => cancelBooking(booking.id),
    onSuccess: () => {
      toast.success('Бронь отменена')
      void queryClient.invalidateQueries({ queryKey: ['my-bookings'] })
      void queryClient.invalidateQueries({ queryKey: ['availability'] })
    },
    onError: (error) => {
      toast.error(getApiErrorMessage(error, 'Не удалось отменить бронь'))
    },
  })

  const canCancel =
    (booking.status === 'PENDING' || booking.status === 'CONFIRMED') &&
    booking.checkIn > todayISO()
  const canReview =
    booking.status === 'CONFIRMED' && booking.checkOut < todayISO()

  return (
    <Card className="flex flex-col gap-3 sm:flex-row">
      <div className="h-28 w-full shrink-0 overflow-hidden rounded-lg bg-muted sm:w-40">
        {booking.listing?.cover ? (
          <img
            src={assetUrl(booking.listing.cover)}
            alt={booking.listing.title}
            className="h-full w-full object-cover"
          />
        ) : null}
      </div>
      <div className="flex flex-1 flex-col gap-2">
        <div className="flex flex-wrap items-center gap-2">
          {booking.listing ? (
            <Link
              to={`/listings/${booking.listing.id}`}
              className="text-lg font-semibold text-foreground hover:underline"
            >
              {booking.listing.title}
            </Link>
          ) : (
            <span className="text-lg font-semibold text-foreground">
              Объект удалён
            </span>
          )}
          <Badge variant={BOOKING_STATUS_VARIANTS[booking.status]}>
            {BOOKING_STATUS_LABELS[booking.status]}
          </Badge>
        </div>
        <p className="text-sm text-muted-foreground">
          {booking.listing?.city} · {formatDate(booking.checkIn)} —{' '}
          {formatDate(booking.checkOut)} · {booking.guestsCount} гостей
        </p>
        <p className="text-sm text-foreground/80">
          Итого: <span className="font-semibold">{formatPrice(booking.totalPrice)}</span>
        </p>
        <div className="mt-auto flex flex-wrap gap-2">
          {canCancel ? (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => cancelMutation.mutate()}
              disabled={cancelMutation.isPending}
            >
              Отменить
            </Button>
          ) : null}
          {canReview ? (
            <Button size="sm" onClick={onReview}>
              Оставить отзыв
            </Button>
          ) : null}
        </div>
      </div>
    </Card>
  )
}

function ReviewModal({
  booking,
  onClose,
}: {
  booking: Booking | null
  onClose: () => void
}) {
  const queryClient = useQueryClient()
  const [rating, setRating] = useState('5')
  const [text, setText] = useState('')

  const reviewMutation = useMutation({
    mutationFn: () =>
      createReview(booking?.id as number, {
        rating: Number(rating),
        text,
      }),
    onSuccess: () => {
      toast.success('Спасибо за отзыв!')
      setText('')
      setRating('5')
      onClose()
      void queryClient.invalidateQueries({ queryKey: ['my-bookings'] })
      if (booking?.listingId) {
        void queryClient.invalidateQueries({
          queryKey: ['reviews', booking.listingId],
        })
        void queryClient.invalidateQueries({
          queryKey: ['listing', booking.listingId],
        })
      }
    },
    onError: (error) => {
      toast.error(getApiErrorMessage(error, 'Не удалось оставить отзыв'))
    },
  })

  return (
    <Modal open={Boolean(booking)} onClose={onClose} title="Оставить отзыв">
      <div className="flex flex-col gap-3">
        <Select
          label="Оценка"
          value={rating}
          onChange={(event) => setRating(event.target.value)}
        >
          {[5, 4, 3, 2, 1].map((value) => (
            <option key={value} value={value}>
              {value}
            </option>
          ))}
        </Select>
        <Textarea
          label="Отзыв"
          value={text}
          onChange={(event) => setText(event.target.value)}
        />
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            Отмена
          </Button>
          <Button
            onClick={() => reviewMutation.mutate()}
            disabled={reviewMutation.isPending || text.trim().length < 3}
          >
            Отправить
          </Button>
        </div>
      </div>
    </Modal>
  )
}
