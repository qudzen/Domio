import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Calendar } from '@/components/ui/calendar'
import type { DateRange } from 'react-day-picker'
import { ru } from 'react-day-picker/locale/ru'
import { useParams } from 'react-router-dom'
import { toast } from 'sonner'
import { addBlockedDate, removeBlockedDate } from '../../api/bookings'
import { getApiErrorMessage } from '../../api/errors'
import { getAvailability, getListing } from '../../api/listings'
import type { Availability } from '../../api/types'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/field'
import { Skeleton } from '@/components/ui/skeleton'
import { formatDate, parseISODate, toISODate } from '../../lib/date'

export function HostCalendarPage() {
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

  if (listingQuery.isLoading || availabilityQuery.isLoading) {
    return <Skeleton className="h-96 w-full" />
  }

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-3xl font-semibold tracking-tight text-foreground">
        Календарь: {listingQuery.data?.title}
      </h1>
      <CalendarControls
        listingId={listingId}
        availability={availabilityQuery.data}
      />
    </div>
  )
}

function CalendarControls({
  listingId,
  availability,
}: {
  listingId: number
  availability?: Availability
}) {
  const queryClient = useQueryClient()
  const [range, setRange] = useState<DateRange | undefined>()
  const [reason, setReason] = useState('')

  const ranges = availability?.ranges ?? []
  const blocked = availability?.blocked ?? []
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

  const invalidate = () => {
    void queryClient.invalidateQueries({
      queryKey: ['availability', listingId],
    })
  }

  const addMutation = useMutation({
    mutationFn: () =>
      addBlockedDate(listingId, {
        from: range?.from ? toISODate(range.from) : '',
        to: range?.to ? toISODate(range.to) : '',
        reason: reason.trim() || undefined,
      }),
    onSuccess: () => {
      toast.success('Даты заблокированы')
      setRange(undefined)
      setReason('')
      invalidate()
    },
    onError: (error) => {
      toast.error(getApiErrorMessage(error, 'Не удалось заблокировать даты'))
    },
  })

  const removeMutation = useMutation({
    mutationFn: (blockId: number) => removeBlockedDate(listingId, blockId),
    onSuccess: () => {
      toast.success('Блокировка снята')
      invalidate()
    },
    onError: (error) => {
      toast.error(getApiErrorMessage(error, 'Не удалось снять блокировку'))
    },
  })

  const canAdd =
    Boolean(range?.from) &&
    Boolean(range?.to) &&
    Boolean(range?.from && range?.to && range.to > range.from)

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Card className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold text-foreground">
          Занятые и заблокированные даты
        </h2>
        <Calendar
          mode="range"
          selected={range}
          onSelect={setRange}
          disabled={[isPast, isBusy]}
          locale={ru}
          numberOfMonths={1}
        />
        <Input
          label="Причина (необязательно)"
          value={reason}
          onChange={(event) => setReason(event.target.value)}
        />
        <Button
          onClick={() => addMutation.mutate()}
          disabled={!canAdd || addMutation.isPending}
        >
          Заблокировать выбранный диапазон
        </Button>
      </Card>

      <Card className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold text-foreground">Блокировки</h2>
        {blocked.length === 0 ? (
          <p className="text-sm text-muted-foreground">Блокировок пока нет.</p>
        ) : (
          <div className="flex flex-col divide-y divide-border">
            {blocked.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between gap-2 py-2"
              >
                <div className="text-sm text-foreground/80">
                  {formatDate(item.from)} — {formatDate(item.to)}
                  {item.reason ? (
                    <span className="block text-xs text-muted-foreground">
                      {item.reason}
                    </span>
                  ) : null}
                </div>
                <Button
                  size="sm"
                  variant="destructive"
                  onClick={() => removeMutation.mutate(item.id)}
                  disabled={removeMutation.isPending}
                >
                  Снять
                </Button>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  )
}
