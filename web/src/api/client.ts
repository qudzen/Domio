import axios from 'axios'
import type { AxiosError, InternalAxiosRequestConfig } from 'axios'
import type { AuthResponse } from './types'

export const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:3000'

export function assetUrl(url: string | null | undefined): string {
  if (!url) return ''
  if (url.startsWith('http://') || url.startsWith('https://')) return url
  return `${API_URL}${url}`
}

let accessToken: string | null = null
let unauthorizedHandler: (() => void) | null = null
let sessionPromise: Promise<AuthResponse | null> | null = null

export function getAccessToken(): string | null {
  return accessToken
}

export function setAccessToken(token: string | null): void {
  accessToken = token
}

export function setUnauthorizedHandler(handler: (() => void) | null): void {
  unauthorizedHandler = handler
}

export const api = axios.create({
  baseURL: `${API_URL}/api`,
  withCredentials: true,
})

const refreshClient = axios.create({
  baseURL: `${API_URL}/api`,
  withCredentials: true,
})

export function restoreSession(): Promise<AuthResponse | null> {
  if (!sessionPromise) {
    sessionPromise = refreshClient
      .post<AuthResponse>('/auth/refresh')
      .then((response) => {
        accessToken = response.data.accessToken
        return response.data
      })
      .catch(() => {
        accessToken = null
        return null
      })
      .finally(() => {
        sessionPromise = null
      })
  }
  return sessionPromise
}

api.interceptors.request.use((config) => {
  if (accessToken) {
    config.headers.set('Authorization', `Bearer ${accessToken}`)
  }
  return config
})

type RetriableConfig = InternalAxiosRequestConfig & { _retry?: boolean }

api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const config = error.config as RetriableConfig | undefined
    const url = config?.url ?? ''
    const isAuthRoute =
      url.includes('/auth/refresh') ||
      url.includes('/auth/login') ||
      url.includes('/auth/register')

    if (
      error.response?.status === 401 &&
      config &&
      !config._retry &&
      !isAuthRoute
    ) {
      config._retry = true
      const session = await restoreSession()
      if (session) {
        config.headers.set('Authorization', `Bearer ${session.accessToken}`)
        return api(config)
      }
      unauthorizedHandler?.()
    }

    return Promise.reject(error)
  },
)
