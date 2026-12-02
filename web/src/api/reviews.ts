import { api } from './client'
import type { Paginated, Review } from './types'

export async function createReview(
  bookingId: number,
  data: { rating: number; text: string },
): Promise<Review> {
  const response = await api.post<Review>(
    `/bookings/${bookingId}/review`,
    data,
  )
  return response.data
}

export async function getListingReviews(
  listingId: number,
  page = 1,
  limit = 10,
): Promise<Paginated<Review>> {
  const response = await api.get<Paginated<Review>>(
    `/listings/${listingId}/reviews`,
    { params: { page, limit } },
  )
  return response.data
}
