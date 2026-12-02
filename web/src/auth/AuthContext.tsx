import { useCallback, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import {
  loginRequest,
  logoutAllRequest,
  logoutRequest,
  registerRequest,
} from '../api/auth'
import {
  restoreSession,
  setAccessToken,
  setUnauthorizedHandler,
} from '../api/client'
import type { User } from '../api/types'
import { AuthContext } from './useAuth'
import type { AuthContextValue } from './useAuth'

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    let active = true

    restoreSession()
      .then((session) => {
        if (active && session) {
          setUser(session.user)
        }
      })
      .finally(() => {
        if (active) {
          setIsLoading(false)
        }
      })

    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    setUnauthorizedHandler(() => {
      setAccessToken(null)
      setUser(null)
    })
    return () => setUnauthorizedHandler(null)
  }, [])

  const login = useCallback(async (email: string, password: string) => {
    const session = await loginRequest(email, password)
    setAccessToken(session.accessToken)
    setUser(session.user)
  }, [])

  const register = useCallback(
    async (name: string, email: string, password: string) => {
      const session = await registerRequest(name, email, password)
      setAccessToken(session.accessToken)
      setUser(session.user)
    },
    [],
  )

  const logout = useCallback(async () => {
    try {
      await logoutRequest()
    } finally {
      setAccessToken(null)
      setUser(null)
    }
  }, [])

  const logoutAll = useCallback(async () => {
    try {
      await logoutAllRequest()
    } finally {
      setAccessToken(null)
      setUser(null)
    }
  }, [])

  const refreshSession = useCallback(async () => {
    const session = await restoreSession()
    setUser(session?.user ?? null)
  }, [])

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      isLoading,
      isAuthenticated: user !== null,
      login,
      register,
      logout,
      logoutAll,
      refreshSession,
      setUser,
    }),
    [user, isLoading, login, register, logout, logoutAll, refreshSession],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
