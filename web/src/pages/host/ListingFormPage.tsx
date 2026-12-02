import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { useNavigate, useParams } from 'react-router-dom'
import { toast } from 'sonner'
import { z } from 'zod'
import { assetUrl } from '../../api/client'
import { getApiErrorMessage } from '../../api/errors'
import {
  createListing,
  deletePhoto,
  getAmenities,
  getListing,
  reorderPhotos,
  setListingAmenities,
  submitListing,
  updateListing,
  uploadPhotos,
} from '../../api/listings'
import type { Listing } from '../../api/types'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/field'
import { Select } from '@/components/field'
import { Skeleton } from '@/components/ui/skeleton'
import { Textarea } from '@/components/field'
import {
  LISTING_STATUS_LABELS,
  LISTING_STATUS_VARIANTS,
} from '../../lib/status'

const schema = z.object({
  title: z.string().min(5, 'Минимум 5 символов').max(120),
  description: z.string().min(20, 'Минимум 20 символов').max(5000),
  type: z.enum(['apartment', 'house', 'room']),
  city: z.string().min(1, 'Укажите город').max(120),
  address: z.string().min(1, 'Укажите адрес').max(255),
  pricePerNight: z.number().int().min(1, 'Цена должна быть больше 0'),
  maxGuests: z.number().int().min(1).max(30),
  rooms: z.number().int().min(1).max(20),
  checkInTime: z
    .string()
    .regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Формат HH:MM'),
  checkOutTime: z
    .string()
    .regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Формат HH:MM'),
  rules: z.string().max(2000).optional(),
})

type FormValues = z.infer<typeof schema>

const EMPTY: FormValues = {
  title: '',
  description: '',
  type: 'apartment',
  city: '',
  address: '',
  pricePerNight: 3000,
  maxGuests: 2,
  rooms: 1,
  checkInTime: '14:00',
  checkOutTime: '12:00',
  rules: '',
}

export function ListingFormPage() {
  const params = useParams()
  const listingId = params.id ? Number(params.id) : undefined

  const amenitiesQuery = useQuery({
    queryKey: ['amenities'],
    queryFn: getAmenities,
  })

  const listingQuery = useQuery({
    queryKey: ['listing', listingId],
    queryFn: () => getListing(listingId as number),
    enabled: Boolean(listingId),
  })

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <h1 className="text-3xl font-semibold tracking-tight text-foreground">
        {listingId ? 'Редактирование объекта' : 'Новый объект'}
      </h1>
      {listingId && listingQuery.isLoading ? (
        <Skeleton className="h-96 w-full" />
      ) : (
        <ListingForm
          listing={listingQuery.data}
          amenities={amenitiesQuery.data ?? []}
        />
      )}
    </div>
  )
}

function ListingForm({
  listing,
  amenities,
}: {
  listing?: Listing
  amenities: { id: number; name: string }[]
}) {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [selectedAmenities, setSelectedAmenities] = useState<number[]>([])
  const listingId = listing?.id

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: EMPTY,
  })

  useEffect(() => {
    if (listing) {
      reset({
        title: listing.title,
        description: listing.description,
        type: (listing.type as FormValues['type']) ?? 'apartment',
        city: listing.city,
        address: listing.address,
        pricePerNight: listing.pricePerNight,
        maxGuests: listing.maxGuests,
        rooms: listing.rooms,
        checkInTime: listing.checkInTime,
        checkOutTime: listing.checkOutTime,
        rules: listing.rules ?? '',
      })
      setSelectedAmenities(listing.amenities.map((item) => item.id))
    }
  }, [listing, reset])

  const saveMutation = useMutation({
    mutationFn: async (values: FormValues) => {
      if (listingId) {
        await updateListing(listingId, values)
        await setListingAmenities(listingId, selectedAmenities)
        return listingId
      }
      const created = await createListing(values)
      await setListingAmenities(created.id, selectedAmenities)
      return created.id
    },
    onSuccess: async (id) => {
      toast.success('Объект сохранён')
      void queryClient.invalidateQueries({ queryKey: ['my-listings'] })
      void queryClient.invalidateQueries({ queryKey: ['listing', id] })
      if (!listingId) {
        navigate(`/host/listings/${id}/edit`)
      }
    },
    onError: (error) => {
      toast.error(getApiErrorMessage(error, 'Не удалось сохранить объект'))
    },
  })

  const submitMutation = useMutation({
    mutationFn: () => submitListing(listingId as number),
    onSuccess: () => {
      toast.success('Объект отправлен на модерацию')
      void queryClient.invalidateQueries({ queryKey: ['my-listings'] })
      void queryClient.invalidateQueries({ queryKey: ['listing', listingId] })
    },
    onError: (error) => {
      toast.error(getApiErrorMessage(error, 'Не удалось отправить на модерацию'))
    },
  })

  const toggleAmenity = (id: number) => {
    setSelectedAmenities((current) =>
      current.includes(id)
        ? current.filter((item) => item !== id)
        : [...current, id],
    )
  }

  return (
    <div className="flex flex-col gap-6">
      {listing ? (
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant={LISTING_STATUS_VARIANTS[listing.status]}>
            {LISTING_STATUS_LABELS[listing.status]}
          </Badge>
          {listing.status === 'REJECTED' && listing.rejectReason ? (
            <span className="text-sm text-destructive">
              {listing.rejectReason}
            </span>
          ) : null}
        </div>
      ) : null}

      <Card>
        <form
          className="flex flex-col gap-4"
          onSubmit={handleSubmit((values) => saveMutation.mutate(values))}
          noValidate
        >
          <Input
            label="Заголовок"
            error={errors.title?.message}
            {...register('title')}
          />
          <Textarea
            label="Описание"
            error={errors.description?.message}
            {...register('description')}
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <Select label="Тип" error={errors.type?.message} {...register('type')}>
              <option value="apartment">Квартира</option>
              <option value="house">Дом</option>
              <option value="room">Комната</option>
            </Select>
            <Input label="Город" error={errors.city?.message} {...register('city')} />
            <Input
              label="Адрес"
              error={errors.address?.message}
              {...register('address')}
            />
            <Input
              label="Цена за ночь, ₽"
              type="number"
              error={errors.pricePerNight?.message}
              {...register('pricePerNight', { valueAsNumber: true })}
            />
            <Input
              label="Макс. гостей"
              type="number"
              error={errors.maxGuests?.message}
              {...register('maxGuests', { valueAsNumber: true })}
            />
            <Input
              label="Комнат"
              type="number"
              error={errors.rooms?.message}
              {...register('rooms', { valueAsNumber: true })}
            />
            <Input
              label="Время заезда"
              error={errors.checkInTime?.message}
              {...register('checkInTime')}
            />
            <Input
              label="Время выезда"
              error={errors.checkOutTime?.message}
              {...register('checkOutTime')}
            />
          </div>
          <Textarea
            label="Правила (необязательно)"
            error={errors.rules?.message}
            {...register('rules')}
          />

          <div className="flex flex-wrap gap-2">
            <Button type="submit" disabled={isSubmitting || saveMutation.isPending}>
              {saveMutation.isPending ? 'Сохранение...' : 'Сохранить'}
            </Button>
            {listing &&
            (listing.status === 'DRAFT' || listing.status === 'REJECTED') ? (
              <Button
                type="button"
                variant="secondary"
                onClick={() => submitMutation.mutate()}
                disabled={submitMutation.isPending}
              >
                Отправить на модерацию
              </Button>
            ) : null}
          </div>
        </form>
      </Card>

      <Card className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold text-foreground">Удобства</h2>
        <div className="grid gap-2 sm:grid-cols-2">
          {amenities.map((amenity) => (
            <label key={amenity.id} className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                className="h-4 w-4 rounded border-border"
                checked={selectedAmenities.includes(amenity.id)}
                onChange={() => toggleAmenity(amenity.id)}
              />
              {amenity.name}
            </label>
          ))}
        </div>
        <p className="text-xs text-muted-foreground">
          Удобства сохраняются вместе с формой объекта.
        </p>
      </Card>

      {listingId ? <PhotosManager listing={listing} /> : null}
    </div>
  )
}

function PhotosManager({ listing }: { listing?: Listing }) {
  const queryClient = useQueryClient()

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ['listing', listing?.id] })
  }

  const uploadMutation = useMutation({
    mutationFn: (files: File[]) => uploadPhotos(listing?.id as number, files),
    onSuccess: () => {
      toast.success('Фото загружены')
      invalidate()
    },
    onError: (error) => {
      toast.error(getApiErrorMessage(error, 'Не удалось загрузить фото'))
    },
  })

  const deleteMutation = useMutation({
    mutationFn: (photoId: number) => deletePhoto(listing?.id as number, photoId),
    onSuccess: () => {
      toast.success('Фото удалено')
      invalidate()
    },
    onError: (error) => {
      toast.error(getApiErrorMessage(error, 'Не удалось удалить фото'))
    },
  })

  const reorderMutation = useMutation({
    mutationFn: (photoIds: number[]) =>
      reorderPhotos(listing?.id as number, photoIds),
    onSuccess: () => {
      invalidate()
    },
    onError: (error) => {
      toast.error(getApiErrorMessage(error, 'Не удалось изменить порядок'))
    },
  })

  const photos = listing?.photos ?? []

  const move = (index: number, direction: -1 | 1) => {
    const target = index + direction
    if (target < 0 || target >= photos.length) return
    const ids = photos.map((photo) => photo.id)
    const [moved] = ids.splice(index, 1)
    ids.splice(target, 0, moved)
    reorderMutation.mutate(ids)
  }

  return (
    <Card className="flex flex-col gap-3">
      <h2 className="text-lg font-semibold text-foreground">Фотографии</h2>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {photos.map((photo, index) => (
          <div key={photo.id} className="flex flex-col gap-1">
            <img
              src={assetUrl(photo.url)}
              alt="Фото объекта"
              className="aspect-square w-full rounded-lg object-cover"
            />
            <div className="flex items-center justify-between gap-1">
              <div className="flex gap-1">
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => move(index, -1)}
                  disabled={index === 0}
                >
                  ↑
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => move(index, 1)}
                  disabled={index === photos.length - 1}
                >
                  ↓
                </Button>
              </div>
              <Button
                size="sm"
                variant="destructive"
                onClick={() => deleteMutation.mutate(photo.id)}
              >
                ×
              </Button>
            </div>
          </div>
        ))}
      </div>
      <label className="inline-flex w-fit cursor-pointer items-center gap-2 rounded-lg border border-border px-3 py-2 text-sm text-foreground/80 hover:bg-muted/50">
        Загрузить фото
        <input
          type="file"
          multiple
          accept="image/jpeg,image/png,image/webp"
          className="hidden"
          onChange={(event) => {
            const files = Array.from(event.target.files ?? [])
            if (files.length > 0) {
              uploadMutation.mutate(files)
            }
            event.target.value = ''
          }}
        />
      </label>
      <p className="text-xs text-muted-foreground">
        JPEG, PNG или WebP, до 5 МБ, максимум 10 фото на объект.
      </p>
    </Card>
  )
}
