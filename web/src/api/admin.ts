import { api } from './client'
import type {
  AdminStats,
  AuditLog,
  Booking,
  BookingStatus,
  Listing,
  ListingStatus,
  Paginated,
  Role,
  User,
} from './types'

export async function getAdminStats(): Promise<AdminStats> {
  const response = await api.get<AdminStats>('/admin/stats')
  return response.data
}

export async function getAdminListings(
  status: ListingStatus,
  page = 1,
  limit = 20,
): Promise<Paginated<Listing>> {
  const response = await api.get<Paginated<Listing>>('/admin/listings', {
    params: { status, page, limit },
  })
  return response.data
}

export async function approveListing(id: number): Promise<Listing> {
  const response = await api.post<Listing>(`/admin/listings/${id}/approve`)
  return response.data
}

export async function rejectListing(
  id: number,
  reason: string,
): Promise<Listing> {
  const response = await api.post<Listing>(`/admin/listings/${id}/reject`, {
    reason,
  })
  return response.data
}

export async function getAdminUsers(
  search: string,
  page = 1,
  limit = 20,
): Promise<Paginated<User>> {
  const response = await api.get<Paginated<User>>('/admin/users', {
    params: { search: search || undefined, page, limit },
  })
  return response.data
}

export async function banUser(id: number): Promise<User> {
  const response = await api.post<User>(`/admin/users/${id}/ban`)
  return response.data
}

export async function unbanUser(id: number): Promise<User> {
  const response = await api.post<User>(`/admin/users/${id}/unban`)
  return response.data
}

export async function setUserRoles(
  id: number,
  roles: Role[],
): Promise<User> {
  const response = await api.post<User>(`/admin/users/${id}/roles`, { roles })
  return response.data
}

export interface AdminBookingsParams {
  status?: BookingStatus
  listingId?: number
  guestId?: number
  page?: number
  limit?: number
}

export async function getAdminBookings(
  params: AdminBookingsParams,
): Promise<Paginated<Booking>> {
  const response = await api.get<Paginated<Booking>>('/admin/bookings', {
    params,
  })
  return response.data
}

export async function adminCancelBooking(id: number): Promise<Booking> {
  const response = await api.post<Booking>(`/admin/bookings/${id}/cancel`)
  return response.data
}

export async function hideReview(id: number): Promise<void> {
  await api.post(`/admin/reviews/${id}/hide`)
}

export async function getAuditLogs(
  params: { actorId?: number; entity?: string; page?: number; limit?: number },
): Promise<Paginated<AuditLog>> {
  const response = await api.get<Paginated<AuditLog>>('/admin/audit-logs', {
    params,
  })
  return response.data
}
