import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import {
  cancelBooking,
  confirmBooking,
  getIncomingBookings,
  rejectBooking,
} from '../../api/bookings'
import { assetUrl } from '../../api/client'
import { getApiErrorMessage } from '../../api/errors'
import type { Booking } from '../../api/types'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { formatDate, todayISO } from '../../lib/date'
import { formatPrice } from '../../lib/format'
import {
  BOOKING_STATUS_LABELS,
  BOOKING_STATUS_VARIANTS,
} from '../../lib/status'

export function HostBookingsPage() {
  const queryClient = useQueryClient()
  const bookingsQuery = useQuery({
    queryKey: ['incoming-bookings'],
    queryFn: () => getIncomingBookings(),
  })

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ['incoming-bookings'] })
  }

  const confirmMutation = useMutation({
    mutationFn: confirmBooking,
    onSuccess: () => {
      toast.success('Бронь подтверждена')
      invalidate()
    },
    onError: (error) => {
      toast.error(getApiErrorMessage(error, 'Не удалось подтвердить'))
    },
  })

  const rejectMutation = useMutation({
    mutationFn: rejectBooking,
    onSuccess: () => {
      toast.success('Бронь отклонена')
      invalidate()
    },
    onError: (error) => {
      toast.error(getApiErrorMessage(error, 'Не удалось отклонить'))
    },
  })

  const cancelMutation = useMutation({
    mutationFn: cancelBooking,
    onSuccess: () => {
      toast.success('Бронь отменена')
      invalidate()
    },
    onError: (error) => {
      toast.error(getApiErrorMessage(error, 'Не удалось отменить'))
    },
  })

  const bookings = bookingsQuery.data ?? []

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-3xl font-semibold tracking-tight text-foreground">Входящие брони</h1>

      {bookingsQuery.isLoading ? (
        <div className="flex flex-col gap-3">
          <Skeleton className="h-28 w-full" />
          <Skeleton className="h-28 w-full" />
        </div>
      ) : bookings.length === 0 ? (
        <Card className="text-muted-foreground">Входящих броней нет.</Card>
      ) : (
        <div className="flex flex-col gap-4">
          {bookings.map((booking) => (
            <HostBookingRow
              key={booking.id}
              booking={booking}
              busy={
                confirmMutation.isPending ||
                rejectMutation.isPending ||
                cancelMutation.isPending
              }
              onConfirm={() => confirmMutation.mutate(booking.id)}
              onReject={() => rejectMutation.mutate(booking.id)}
              onCancel={() => cancelMutation.mutate(booking.id)}
            />
          ))}
        </div>
      )}
    </div>
  )
}

function HostBookingRow({
  booking,
  onConfirm,
  onReject,
  onCancel,
  busy,
}: {
  booking: Booking
  onConfirm: () => void
  onReject: () => void
  onCancel: () => void
  busy: boolean
}) {
  const canModerate = booking.status === 'PENDING'
  const canCancel =
    (booking.status === 'PENDING' || booking.status === 'CONFIRMED') &&
    booking.checkIn > todayISO()

  return (
    <Card className="flex flex-col gap-3 sm:flex-row">
      <div className="h-24 w-full shrink-0 overflow-hidden rounded-lg bg-muted sm:w-36">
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
          ) : null}
          <Badge variant={BOOKING_STATUS_VARIANTS[booking.status]}>
            {BOOKING_STATUS_LABELS[booking.status]}
          </Badge>
        </div>
        <p className="text-sm text-muted-foreground">
          Гость: {booking.guest?.name ?? '—'} · {formatDate(booking.checkIn)} —{' '}
          {formatDate(booking.checkOut)} · {booking.guestsCount} гостей
        </p>
        <p className="text-sm text-foreground/80">
          Сумма: <span className="font-semibold">{formatPrice(booking.totalPrice)}</span>
        </p>
        <div className="mt-auto flex flex-wrap gap-2">
          {canModerate ? (
            <>
              <Button size="sm" onClick={onConfirm} disabled={busy}>
                Подтвердить
              </Button>
              <Button
                size="sm"
                variant="destructive"
                onClick={onReject}
                disabled={busy}
              >
                Отклонить
              </Button>
            </>
          ) : null}
          {canCancel ? (
            <Button
              size="sm"
              variant="secondary"
              onClick={onCancel}
              disabled={busy}
            >
              Отменить
            </Button>
          ) : null}
        </div>
      </div>
    </Card>
  )
}
