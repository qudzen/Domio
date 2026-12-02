import { api } from './client'
import type { AuthResponse, User } from './types'

export async function loginRequest(
  email: string,
  password: string,
): Promise<AuthResponse> {
  const response = await api.post<AuthResponse>('/auth/login', {
    email,
    password,
  })
  return response.data
}

export async function registerRequest(
  name: string,
  email: string,
  password: string,
): Promise<AuthResponse> {
  const response = await api.post<AuthResponse>('/auth/register', {
    name,
    email,
    password,
  })
  return response.data
}

export async function logoutRequest(): Promise<void> {
  await api.post('/auth/logout')
}

export async function logoutAllRequest(): Promise<void> {
  await api.post('/auth/logout-all')
}

export async function updateProfileRequest(data: {
  name?: string
  phone?: string
}): Promise<User> {
  const response = await api.patch<User>('/users/me', data)
  return response.data
}

export async function changePasswordRequest(data: {
  currentPassword: string
  newPassword: string
}): Promise<void> {
  await api.post('/users/me/password', data)
}

export async function becomeHostRequest(): Promise<User> {
  const response = await api.post<User>('/users/me/become-host')
  return response.data
}
