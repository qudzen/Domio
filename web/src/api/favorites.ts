import { api } from './client'
import type { ListingSummary } from './types'

export async function getFavorites(): Promise<ListingSummary[]> {
  const response = await api.get<ListingSummary[]>('/favorites')
  return response.data
}

export async function addFavorite(listingId: number): Promise<void> {
  await api.put(`/favorites/${listingId}`)
}

export async function removeFavorite(listingId: number): Promise<void> {
  await api.delete(`/favorites/${listingId}`)
}
