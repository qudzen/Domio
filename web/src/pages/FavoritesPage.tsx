import { HeartOff } from 'lucide-react'
import { useQuery } from '@tanstack/react-query'
import { getFavorites } from '../api/favorites'
import { ListingCard } from '../components/ListingCard'
import { Card } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'

export function FavoritesPage() {
  const favoritesQuery = useQuery({
    queryKey: ['favorites'],
    queryFn: getFavorites,
  })

  const items = favoritesQuery.data ?? []

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-3xl font-semibold tracking-tight text-foreground">
          Избранное
        </h1>
        <p className="text-sm text-muted-foreground">
          Объекты, которые вы сохранили для будущих поездок.
        </p>
      </div>
      {favoritesQuery.isLoading ? (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 3 }).map((_, index) => (
            <Skeleton key={index} className="h-72 w-full rounded-2xl" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <Card className="flex flex-col items-center gap-2 p-12 text-center">
          <HeartOff className="size-8 text-muted-foreground" />
          <p className="font-medium text-foreground">Пока ничего нет</p>
          <p className="text-sm text-muted-foreground">
            Нажмите на сердечко у понравившегося объекта, чтобы сохранить его
            здесь.
          </p>
        </Card>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((listing) => (
            <ListingCard key={listing.id} listing={listing} />
          ))}
        </div>
      )}
    </div>
  )
}
