import type { BookingStatus, ListingStatus } from '../api/types'

export type BadgeVariant =
  | 'default'
  | 'secondary'
  | 'destructive'
  | 'outline'
  | 'success'
  | 'warning'
  | 'info'

export const LISTING_STATUS_LABELS: Record<ListingStatus, string> = {
  DRAFT: 'Черновик',
  PENDING: 'На модерации',
  PUBLISHED: 'Опубликован',
  REJECTED: 'Отклонён',
  ARCHIVED: 'Архив',
}

export const LISTING_STATUS_VARIANTS: Record<ListingStatus, BadgeVariant> = {
  DRAFT: 'secondary',
  PENDING: 'warning',
  PUBLISHED: 'success',
  REJECTED: 'destructive',
  ARCHIVED: 'outline',
}

export const BOOKING_STATUS_LABELS: Record<BookingStatus, string> = {
  PENDING: 'Ожидает',
  CONFIRMED: 'Подтверждена',
  REJECTED: 'Отклонена',
  CANCELLED: 'Отменена',
}

export const BOOKING_STATUS_VARIANTS: Record<BookingStatus, BadgeVariant> = {
  PENDING: 'warning',
  CONFIRMED: 'success',
  REJECTED: 'destructive',
  CANCELLED: 'secondary',
}
