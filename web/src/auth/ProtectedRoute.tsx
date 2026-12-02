import { Navigate, useLocation } from 'react-router-dom'
import type { ReactNode } from 'react'
import type { Role } from '../api/types'
import { Skeleton } from '@/components/ui/skeleton'
import { useAuth } from './useAuth'

interface ProtectedRouteProps {
  children: ReactNode
  roles?: Role[]
}

export function ProtectedRoute({ children, roles }: ProtectedRouteProps) {
  const { user, isLoading } = useAuth()
  const location = useLocation()

  if (isLoading) {
    return (
      <div className="flex justify-center py-16">
        <Skeleton className="h-8 w-48" />
      </div>
    )
  }

  if (!user) {
    return (
      <Navigate
        to="/login"
        replace
        state={{ from: `${location.pathname}${location.search}` }}
      />
    )
  }

  if (
    roles &&
    roles.length > 0 &&
    !roles.some((role) => user.roles.includes(role))
  ) {
    return (
      <div className="flex flex-col items-center gap-2 py-16 text-center">
        <h1 className="text-2xl font-bold text-foreground">Нет доступа</h1>
        <p className="text-muted-foreground">
          У вас недостаточно прав для просмотра этой страницы.
        </p>
      </div>
    )
  }

  return <>{children}</>
}
