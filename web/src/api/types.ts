export type Role = 'USER' | 'HOST' | 'ADMIN'

export type UserStatus = 'ACTIVE' | 'BANNED'

export interface User {
  id: number
  email: string
  name: string
  phone: string | null
  roles: Role[]
  status: UserStatus
  createdAt: string
  updatedAt: string
}

export interface AuthResponse {
  accessToken: string
  user: User
}

export type ListingStatus =
  | 'DRAFT'
  | 'PENDING'
  | 'PUBLISHED'
  | 'REJECTED'
  | 'ARCHIVED'

export type ListingType = 'apartment' | 'house' | 'room'

export interface Amenity {
  id: number
  name: string
}

export interface ListingPhoto {
  id: number
  listingId: number
  url: string
  position: number
}

export interface ListingHost {
  id: number
  name: string
  email?: string
}

export interface Listing {
  id: number
  hostId: number
  title: string
  description: string
  type: string
  city: string
  address: string
  pricePerNight: number
  maxGuests: number
  rooms: number
  checkInTime: string
  checkOutTime: string
  rules: string | null
  status: ListingStatus
  rejectReason: string | null
  ratingAvg: number
  ratingCount: number
  createdAt: string
  updatedAt: string
  photos: ListingPhoto[]
  amenities: Amenity[]
  host: ListingHost | null
}

export interface ListingSummary {
  id: number
  title: string
  city: string
  type: string
  pricePerNight: number
  maxGuests: number
  rooms: number
  ratingAvg: number
  ratingCount: number
  cover: string | null
}

export interface Paginated<T> {
  items: T[]
  total: number
  page: number
  limit: number
}

export type BookingStatus = 'PENDING' | 'CONFIRMED' | 'REJECTED' | 'CANCELLED'

export interface BookingListing {
  id: number
  title: string
  city: string
  address?: string
  pricePerNight?: number
  cover: string | null
}

export interface Booking {
  id: number
  listingId: number
  guestId: number
  checkIn: string
  checkOut: string
  guestsCount: number
  totalPrice: number
  status: BookingStatus
  cancelledById: number | null
  createdAt: string
  updatedAt: string
  nights?: number
  listing: BookingListing | null
  guest: { id: number; name: string } | null
}

export interface BlockedDate {
  id: number
  listingId: number
  from: string
  to: string
  reason: string | null
}

export interface Availability {
  ranges: { from: string; to: string }[]
  bookings: { id: number; checkIn: string; checkOut: string; status: string }[]
  blocked: BlockedDate[]
}

export interface Review {
  id: number
  rating: number
  text: string
  createdAt: string
  author: { id: number; name: string } | null
}

export interface AdminStats {
  users: number
  listingsByStatus: Record<string, number>
  bookingsByStatus: Record<string, number>
  bookingsByDay: { day: string; count: number }[]
  topCities: { city: string; count: number }[]
}

export interface AuditLog {
  id: number
  actorId: number | null
  action: string
  entity: string
  entityId: string
  meta: Record<string, unknown> | null
  ip: string | null
  createdAt: string
}
