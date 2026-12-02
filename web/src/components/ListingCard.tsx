import { Star } from 'lucide-react'
import { Link } from 'react-router-dom'
import { assetUrl } from '@/api/client'
import type { ListingSummary } from '@/api/types'
import { FavoriteButton } from '@/components/FavoriteButton'
import { Badge } from '@/components/ui/badge'
import { Card } from '@/components/ui/card'
import { formatPrice, formatRating } from '@/lib/format'

const TYPE_LABELS: Record<string, string> = {
  apartment: 'Квартира',
  house: 'Дом',
  room: 'Комната',
}

export function ListingCard({
  listing,
  showFavorite = true,
}: {
  listing: ListingSummary
  showFavorite?: boolean
}) {
  return (
    <Card className="group relative overflow-hidden rounded-2xl border-border/60 p-0 shadow-sm transition duration-200 hover:-translate-y-1 hover:shadow-lg">
      {showFavorite ? (
        <div className="absolute right-3 top-3 z-10">
          <FavoriteButton listingId={listing.id} />
        </div>
      ) : null}
      <Link to={`/listings/${listing.id}`} className="block">
        <div className="aspect-[4/3] w-full overflow-hidden bg-muted">
          {listing.cover ? (
            <img
              src={assetUrl(listing.cover)}
              alt={listing.title}
              className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
              loading="lazy"
            />
          ) : (
            <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
              Нет фото
            </div>
          )}
        </div>
        <div className="flex flex-col gap-2 p-4">
          <div className="flex items-start justify-between gap-2">
            <h3 className="line-clamp-1 text-base font-semibold text-foreground">
              {listing.title}
            </h3>
            <span className="flex shrink-0 items-center gap-1 text-sm font-medium text-foreground">
              <Star className="size-4 fill-primary text-primary" />
              {formatRating(listing.ratingAvg)}
              <span className="text-xs font-normal text-muted-foreground">
                ({listing.ratingCount})
              </span>
            </span>
          </div>
          <p className="text-sm text-muted-foreground">
            {listing.city} · до {listing.maxGuests} гостей
          </p>
          <div className="mt-1 flex items-center justify-between">
            <span className="text-base font-semibold text-foreground">
              {formatPrice(listing.pricePerNight)}
              <span className="text-sm font-normal text-muted-foreground">
                {' '}
                / ночь
              </span>
            </span>
            <Badge variant="secondary">
              {TYPE_LABELS[listing.type] ?? listing.type}
            </Badge>
          </div>
        </div>
      </Link>
    </Card>
  )
}
