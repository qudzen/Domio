import { api } from './client'
import type {
  Amenity,
  Availability,
  Listing,
  ListingPhoto,
  Paginated,
  ListingSummary,
} from './types'

export interface ListingSearchParams {
  city?: string
  checkIn?: string
  checkOut?: string
  guests?: number
  priceMin?: number
  priceMax?: number
  type?: string
  amenities?: number[]
  sort?: 'price_asc' | 'price_desc' | 'rating' | 'newest'
  page?: number
  limit?: number
}

export async function searchListings(
  params: ListingSearchParams,
): Promise<Paginated<ListingSummary>> {
  const response = await api.get<Paginated<ListingSummary>>('/listings', {
    params: {
      ...params,
      amenities:
        params.amenities && params.amenities.length > 0
          ? params.amenities.join(',')
          : undefined,
    },
  })
  return response.data
}

export async function getListing(id: number): Promise<Listing> {
  const response = await api.get<Listing>(`/listings/${id}`)
  return response.data
}

export async function getMyListings(): Promise<Listing[]> {
  const response = await api.get<Listing[]>('/listings/my')
  return response.data
}

export async function getAmenities(): Promise<Amenity[]> {
  const response = await api.get<Amenity[]>('/amenities')
  return response.data
}

export interface ListingInput {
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
  rules?: string
}

export async function createListing(data: ListingInput): Promise<Listing> {
  const response = await api.post<Listing>('/listings', data)
  return response.data
}

export async function updateListing(
  id: number,
  data: Partial<ListingInput>,
): Promise<Listing> {
  const response = await api.patch<Listing>(`/listings/${id}`, data)
  return response.data
}

export async function submitListing(id: number): Promise<Listing> {
  const response = await api.post<Listing>(`/listings/${id}/submit`)
  return response.data
}

export async function archiveListing(id: number): Promise<Listing> {
  const response = await api.post<Listing>(`/listings/${id}/archive`)
  return response.data
}

export async function deleteListing(id: number): Promise<void> {
  await api.delete(`/listings/${id}`)
}

export async function setListingAmenities(
  id: number,
  amenityIds: number[],
): Promise<Amenity[]> {
  const response = await api.put<Amenity[]>(`/listings/${id}/amenities`, {
    amenityIds,
  })
  return response.data
}

export async function uploadPhotos(
  id: number,
  files: File[],
): Promise<ListingPhoto[]> {
  const formData = new FormData()
  files.forEach((file) => formData.append('files', file))
  const response = await api.post<ListingPhoto[]>(
    `/listings/${id}/photos`,
    formData,
  )
  return response.data
}

export async function deletePhoto(
  id: number,
  photoId: number,
): Promise<void> {
  await api.delete(`/listings/${id}/photos/${photoId}`)
}

export async function reorderPhotos(
  id: number,
  photoIds: number[],
): Promise<ListingPhoto[]> {
  const response = await api.patch<ListingPhoto[]>(
    `/listings/${id}/photos/order`,
    { photoIds },
  )
  return response.data
}

export async function getAvailability(id: number): Promise<Availability> {
  const response = await api.get<Availability>(`/listings/${id}/availability`)
  return response.data
}
