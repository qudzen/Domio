import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { toast } from 'sonner'
import { adminCancelBooking, getAdminBookings } from '../../api/admin'
import { getApiErrorMessage } from '../../api/errors'
import type { BookingStatus } from '../../api/types'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Pagination } from '@/components/app-pagination'
import { Select } from '@/components/field'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { formatDate } from '../../lib/date'
import { formatPrice } from '../../lib/format'
import {
  BOOKING_STATUS_LABELS,
  BOOKING_STATUS_VARIANTS,
} from '../../lib/status'

const STATUSES: BookingStatus[] = [
  'PENDING',
  'CONFIRMED',
  'REJECTED',
  'CANCELLED',
]

export function AdminBookingsPage() {
  const queryClient = useQueryClient()
  const [status, setStatus] = useState<'' | BookingStatus>('')
  const [page, setPage] = useState(1)

  const bookingsQuery = useQuery({
    queryKey: ['admin-bookings', status, page],
    queryFn: () =>
      getAdminBookings({
        status: status || undefined,
        page,
      }),
  })

  const cancelMutation = useMutation({
    mutationFn: adminCancelBooking,
    onSuccess: () => {
      toast.success('Бронь отменена')
      void queryClient.invalidateQueries({ queryKey: ['admin-bookings'] })
    },
    onError: (error) => {
      toast.error(getApiErrorMessage(error, 'Не удалось отменить бронь'))
    },
  })

  const data = bookingsQuery.data
  const totalPages = data ? Math.max(1, Math.ceil(data.total / data.limit)) : 1

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-semibold tracking-tight text-foreground">Брони</h1>
        <Select
          value={status}
          onChange={(event) => {
            setStatus(event.target.value as '' | BookingStatus)
            setPage(1)
          }}
          className="w-52"
        >
          <option value="">Все статусы</option>
          {STATUSES.map((value) => (
            <option key={value} value={value}>
              {BOOKING_STATUS_LABELS[value]}
            </option>
          ))}
        </Select>
      </div>

      {bookingsQuery.isLoading ? (
        <Skeleton className="h-64 w-full" />
      ) : (
        <Card className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>ID</TableHead>
                <TableHead>Объект</TableHead>
                <TableHead>Гость</TableHead>
                <TableHead>Даты</TableHead>
                <TableHead>Сумма</TableHead>
                <TableHead>Статус</TableHead>
                <TableHead>Действия</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {(data?.items ?? []).map((booking) => (
                <TableRow key={booking.id}>
                  <TableCell>{booking.id}</TableCell>
                  <TableCell>{booking.listing?.title ?? '—'}</TableCell>
                  <TableCell>{booking.guest?.name ?? '—'}</TableCell>
                  <TableCell>
                    {formatDate(booking.checkIn)} —{' '}
                    {formatDate(booking.checkOut)}
                  </TableCell>
                  <TableCell>{formatPrice(booking.totalPrice)}</TableCell>
                  <TableCell>
                    <Badge variant={BOOKING_STATUS_VARIANTS[booking.status]}>
                      {BOOKING_STATUS_LABELS[booking.status]}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    {booking.status === 'PENDING' ||
                    booking.status === 'CONFIRMED' ? (
                      <Button
                        size="sm"
                        variant="destructive"
                        onClick={() => cancelMutation.mutate(booking.id)}
                        disabled={cancelMutation.isPending}
                      >
                        Отменить
                      </Button>
                    ) : (
                      '—'
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      )}

      <Pagination page={page} totalPages={totalPages} onChange={setPage} />
    </div>
  )
}
