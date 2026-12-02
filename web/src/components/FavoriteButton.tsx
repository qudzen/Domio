import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Heart } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { addFavorite, getFavorites, removeFavorite } from '@/api/favorites'
import { getApiErrorMessage } from '@/api/errors'
import { useAuth } from '@/auth/useAuth'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

interface FavoriteButtonProps {
  listingId: number
  className?: string
}

export function FavoriteButton({
  listingId,
  className = '',
}: FavoriteButtonProps) {
  const { user } = useAuth()
  const navigate = useNavigate()
  const queryClient = useQueryClient()

  const favoritesQuery = useQuery({
    queryKey: ['favorites'],
    queryFn: getFavorites,
    enabled: Boolean(user),
  })

  const isFavorite = Boolean(
    favoritesQuery.data?.some((item) => item.id === listingId),
  )

  const mutation = useMutation({
    mutationFn: async () => {
      if (isFavorite) {
        await removeFavorite(listingId)
      } else {
        await addFavorite(listingId)
      }
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['favorites'] })
      toast.success(
        isFavorite ? 'Убрано из избранного' : 'Добавлено в избранное',
      )
    },
    onError: (error) => {
      toast.error(getApiErrorMessage(error, 'Не удалось обновить избранное'))
    },
  })

  const handleClick = () => {
    if (!user) {
      navigate('/login')
      return
    }
    mutation.mutate()
  }

  return (
    <Button
      type="button"
      variant="secondary"
      onClick={handleClick}
      disabled={mutation.isPending}
      aria-label={isFavorite ? 'Убрать из избранного' : 'В избранное'}
      className={cn(
        'size-9 rounded-full border-0 bg-background/90 p-0 shadow-sm backdrop-blur transition hover:bg-background hover:text-primary',
        className,
      )}
    >
      <Heart
        className={cn('size-4', isFavorite && 'fill-primary text-primary')}
      />
    </Button>
  )
}
