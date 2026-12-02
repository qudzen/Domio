import { Navigate } from 'react-router-dom'
import type { ReactNode } from 'react'
import { Skeleton } from '@/components/ui/skeleton'
import { useAuth } from './useAuth'

export function GuestRoute({ children }: { children: ReactNode }) {
  const { user, isLoading } = useAuth()

  if (isLoading) {
    return (
      <div className="flex justify-center py-16">
        <Skeleton className="h-8 w-48" />
      </div>
    )
  }

  if (user) {
    return <Navigate to="/profile" replace />
  }

  return <>{children}</>
}
