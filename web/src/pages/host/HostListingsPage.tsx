import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import { assetUrl } from '../../api/client'
import { getApiErrorMessage } from '../../api/errors'
import {
  archiveListing,
  deleteListing,
  getMyListings,
  submitListing,
} from '../../api/listings'
import type { Listing } from '../../api/types'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { formatPrice } from '../../lib/format'
import {
  LISTING_STATUS_LABELS,
  LISTING_STATUS_VARIANTS,
} from '../../lib/status'

export function HostListingsPage() {
  const queryClient = useQueryClient()
  const listingsQuery = useQuery({
    queryKey: ['my-listings'],
    queryFn: getMyListings,
  })

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ['my-listings'] })
  }

  const submitMutation = useMutation({
    mutationFn: submitListing,
    onSuccess: () => {
      toast.success('Объект отправлен на модерацию')
      invalidate()
    },
    onError: (error) => {
      toast.error(getApiErrorMessage(error, 'Не удалось отправить на модерацию'))
    },
  })

  const archiveMutation = useMutation({
    mutationFn: archiveListing,
    onSuccess: () => {
      toast.success('Объект перемещён в архив')
      invalidate()
    },
    onError: (error) => {
      toast.error(getApiErrorMessage(error, 'Не удалось архивировать'))
    },
  })

  const deleteMutation = useMutation({
    mutationFn: deleteListing,
    onSuccess: () => {
      toast.success('Объект удалён')
      invalidate()
    },
    onError: (error) => {
      toast.error(getApiErrorMessage(error, 'Не удалось удалить объект'))
    },
  })

  const listings = listingsQuery.data ?? []

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-semibold tracking-tight text-foreground">Мои объекты</h1>
        <Link to="/host/listings/new">
          <Button>Создать объект</Button>
        </Link>
      </div>

      {listingsQuery.isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2">
          <Skeleton className="h-40 w-full" />
          <Skeleton className="h-40 w-full" />
        </div>
      ) : listings.length === 0 ? (
        <Card className="text-center text-muted-foreground">
          Пока нет объектов. Создайте первый объект и отправьте его на модерацию.
        </Card>
      ) : (
        <div className="flex flex-col gap-4">
          {listings.map((listing) => (
            <HostListingRow
              key={listing.id}
              listing={listing}
              onSubmit={() => submitMutation.mutate(listing.id)}
              onArchive={() => archiveMutation.mutate(listing.id)}
              onDelete={() => {
                if (window.confirm('Удалить объект?')) {
                  deleteMutation.mutate(listing.id)
                }
              }}
              busy={
                submitMutation.isPending ||
                archiveMutation.isPending ||
                deleteMutation.isPending
              }
            />
          ))}
        </div>
      )}
    </div>
  )
}

function HostListingRow({
  listing,
  onSubmit,
  onArchive,
  onDelete,
  busy,
}: {
  listing: Listing
  onSubmit: () => void
  onArchive: () => void
  onDelete: () => void
  busy: boolean
}) {
  const cover = listing.photos[0]?.url

  return (
    <Card className="flex flex-col gap-4 sm:flex-row">
      <div className="h-32 w-full shrink-0 overflow-hidden rounded-lg bg-muted sm:w-48">
        {cover ? (
          <img
            src={assetUrl(cover)}
            alt={listing.title}
            className="h-full w-full object-cover"
          />
        ) : (
          <div className="flex h-full items-center justify-center text-sm text-muted-foreground/70">
            Нет фото
          </div>
        )}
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
          {listing.city}, {listing.address} · {formatPrice(listing.pricePerNight)}{' '}
          / ночь
        </p>
        {listing.status === 'REJECTED' && listing.rejectReason ? (
          <p className="text-sm text-destructive">
            Причина отклонения: {listing.rejectReason}
          </p>
        ) : null}
        <div className="mt-auto flex flex-wrap gap-2">
          <Link to={`/host/listings/${listing.id}/edit`}>
            <Button variant="secondary" size="sm">
              Редактировать
            </Button>
          </Link>
          {listing.status === 'DRAFT' || listing.status === 'REJECTED' ? (
            <Button size="sm" onClick={onSubmit} disabled={busy}>
              На модерацию
            </Button>
          ) : null}
          <Link to={`/host/listings/${listing.id}/calendar`}>
            <Button variant="ghost" size="sm">
              Календарь
            </Button>
          </Link>
          {listing.status !== 'ARCHIVED' ? (
            <Button
              variant="ghost"
              size="sm"
              onClick={onArchive}
              disabled={busy}
            >
              В архив
            </Button>
          ) : null}
          <Button
            variant="destructive"
            size="sm"
            onClick={onDelete}
            disabled={busy}
          >
            Удалить
          </Button>
        </div>
      </div>
    </Card>
  )
}
