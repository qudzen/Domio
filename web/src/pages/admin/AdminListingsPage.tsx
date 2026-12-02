import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import {
  approveListing,
  getAdminListings,
  rejectListing,
} from '../../api/admin'
import { assetUrl } from '../../api/client'
import { getApiErrorMessage } from '../../api/errors'
import type { Listing, ListingStatus } from '../../api/types'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Modal } from '@/components/app-modal'
import { Pagination } from '@/components/app-pagination'
import { Select } from '@/components/field'
import { Skeleton } from '@/components/ui/skeleton'
import { Textarea } from '@/components/field'
import { formatPrice } from '../../lib/format'
import {
  LISTING_STATUS_LABELS,
  LISTING_STATUS_VARIANTS,
} from '../../lib/status'

const STATUSES: ListingStatus[] = [
  'PENDING',
  'DRAFT',
  'PUBLISHED',
  'REJECTED',
  'ARCHIVED',
]

export function AdminListingsPage() {
  const queryClient = useQueryClient()
  const [status, setStatus] = useState<ListingStatus>('PENDING')
  const [page, setPage] = useState(1)
  const [rejectTarget, setRejectTarget] = useState<Listing | null>(null)
  const [reason, setReason] = useState('')

  const listingsQuery = useQuery({
    queryKey: ['admin-listings', status, page],
    queryFn: () => getAdminListings(status, page),
  })

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ['admin-listings'] })
    void queryClient.invalidateQueries({ queryKey: ['admin-stats'] })
  }

  const approveMutation = useMutation({
    mutationFn: approveListing,
    onSuccess: () => {
      toast.success('Объект опубликован')
      invalidate()
    },
    onError: (error) => {
      toast.error(getApiErrorMessage(error, 'Не удалось опубликовать'))
    },
  })

  const rejectMutation = useMutation({
    mutationFn: () =>
      rejectListing(rejectTarget?.id as number, reason.trim()),
    onSuccess: () => {
      toast.success('Объект отклонён')
      setRejectTarget(null)
      setReason('')
      invalidate()
    },
    onError: (error) => {
      toast.error(getApiErrorMessage(error, 'Не удалось отклонить'))
    },
  })

  const data = listingsQuery.data
  const totalPages = data
    ? Math.max(1, Math.ceil(data.total / data.limit))
    : 1

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-semibold tracking-tight text-foreground">Модерация</h1>
        <Select
          value={status}
          onChange={(event) => {
            setStatus(event.target.value as ListingStatus)
            setPage(1)
          }}
          className="w-52"
        >
          {STATUSES.map((value) => (
            <option key={value} value={value}>
              {LISTING_STATUS_LABELS[value]}
            </option>
          ))}
        </Select>
      </div>

      {listingsQuery.isLoading ? (
        <div className="flex flex-col gap-3">
          <Skeleton className="h-36 w-full" />
          <Skeleton className="h-36 w-full" />
        </div>
      ) : (data?.items.length ?? 0) === 0 ? (
        <Card className="text-muted-foreground">В этом статусе объектов нет.</Card>
      ) : (
        <div className="flex flex-col gap-4">
          {data?.items.map((listing) => (
            <Card key={listing.id} className="flex flex-col gap-3 sm:flex-row">
              <div className="h-32 w-full shrink-0 overflow-hidden rounded-lg bg-muted sm:w-48">
                {listing.photos[0] ? (
                  <img
                    src={assetUrl(listing.photos[0].url)}
                    alt={listing.title}
                    className="h-full w-full object-cover"
                  />
                ) : null}
              </div>
              <div className="flex flex-1 flex-col gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-lg font-semibold text-foreground">
                    {listing.title}
                  </h2>
                  <Badge variant={LISTING_STATUS_VARIANTS[listing.status]}>
                    {LISTING_STATUS_LABELS[listing.status]}
                  </Badge>
                </div>
                <p className="text-sm text-muted-foreground">
                  {listing.city}, {listing.address} ·{' '}
                  {formatPrice(listing.pricePerNight)} / ночь · фото:{' '}
                  {listing.photos.length}
                </p>
                <p className="text-sm text-muted-foreground">
                  Хозяин: {listing.host?.name} ({listing.host?.email})
                </p>
                <p className="line-clamp-2 text-sm text-muted-foreground">
                  {listing.description}
                </p>
                <div className="mt-auto flex flex-wrap gap-2">
                  <Link to={`/listings/${listing.id}`} target="_blank">
                    <Button variant="ghost" size="sm">
                      Открыть
                    </Button>
                  </Link>
                  {listing.status === 'PENDING' ? (
                    <>
                      <Button
                        size="sm"
                        onClick={() => approveMutation.mutate(listing.id)}
                        disabled={approveMutation.isPending}
                      >
                        Опубликовать
                      </Button>
                      <Button
                        size="sm"
                        variant="destructive"
                        onClick={() => {
                          setRejectTarget(listing)
                          setReason('')
                        }}
                      >
                        Отклонить
                      </Button>
                    </>
                  ) : null}
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Pagination page={page} totalPages={totalPages} onChange={setPage} />

      <Modal
        open={Boolean(rejectTarget)}
        onClose={() => setRejectTarget(null)}
        title="Причина отклонения"
      >
        <div className="flex flex-col gap-3">
          <Textarea
            label="Причина"
            value={reason}
            onChange={(event) => setReason(event.target.value)}
          />
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setRejectTarget(null)}>
              Отмена
            </Button>
            <Button
              variant="destructive"
              onClick={() => rejectMutation.mutate()}
              disabled={reason.trim().length < 1 || rejectMutation.isPending}
            >
              Отклонить
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  )
}
