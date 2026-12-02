import { api } from './client'
import type { BlockedDate, Booking, BookingStatus } from './types'

export interface CreateBookingInput {
  listingId: number
  checkIn: string
  checkOut: string
  guestsCount: number
}

export async function createBooking(
  data: CreateBookingInput,
): Promise<Booking> {
  const response = await api.post<Booking>('/bookings', data)
  return response.data
}

export async function getMyBookings(
  status?: BookingStatus,
): Promise<Booking[]> {
  const response = await api.get<Booking[]>('/bookings/my', {
    params: status ? { status } : undefined,
  })
  return response.data
}

export async function getIncomingBookings(
  status?: BookingStatus,
): Promise<Booking[]> {
  const response = await api.get<Booking[]>('/bookings/incoming', {
    params: status ? { status } : undefined,
  })
  return response.data
}

export async function getBooking(id: number): Promise<Booking> {
  const response = await api.get<Booking>(`/bookings/${id}`)
  return response.data
}

export async function confirmBooking(id: number): Promise<Booking> {
  const response = await api.post<Booking>(`/bookings/${id}/confirm`)
  return response.data
}

export async function rejectBooking(id: number): Promise<Booking> {
  const response = await api.post<Booking>(`/bookings/${id}/reject`)
  return response.data
}

export async function cancelBooking(id: number): Promise<Booking> {
  const response = await api.post<Booking>(`/bookings/${id}/cancel`)
  return response.data
}

export async function addBlockedDate(
  listingId: number,
  data: { from: string; to: string; reason?: string },
): Promise<BlockedDate> {
  const response = await api.post<BlockedDate>(
    `/listings/${listingId}/blocked-dates`,
    data,
  )
  return response.data
}

export async function removeBlockedDate(
  listingId: number,
  blockId: number,
): Promise<void> {
  await api.delete(`/listings/${listingId}/blocked-dates/${blockId}`)
}
