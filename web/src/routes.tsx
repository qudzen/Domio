import type { ReactNode } from 'react'
import { createBrowserRouter } from 'react-router-dom'
import { GuestRoute } from './auth/GuestRoute'
import { ProtectedRoute } from './auth/ProtectedRoute'
import { Layout } from './components/layout/Layout'
import { ErrorPage } from './pages/ErrorPage'
import { FavoritesPage } from './pages/FavoritesPage'
import { HomePage } from './pages/HomePage'
import { ListingDetailPage } from './pages/ListingDetailPage'
import { LoginPage } from './pages/LoginPage'
import { NotFoundPage } from './pages/NotFoundPage'
import { ProfilePage } from './pages/ProfilePage'
import { RegisterPage } from './pages/RegisterPage'
import { SearchPage } from './pages/SearchPage'
import { TripsPage } from './pages/TripsPage'
import { AdminAuditPage } from './pages/admin/AdminAuditPage'
import { AdminBookingsPage } from './pages/admin/AdminBookingsPage'
import { AdminDashboardPage } from './pages/admin/AdminDashboardPage'
import { AdminLayout } from './pages/admin/AdminLayout'
import { AdminListingsPage } from './pages/admin/AdminListingsPage'
import { AdminUsersPage } from './pages/admin/AdminUsersPage'
import { HostBookingsPage } from './pages/host/HostBookingsPage'
import { HostCalendarPage } from './pages/host/HostCalendarPage'
import { HostListingsPage } from './pages/host/HostListingsPage'
import { ListingFormPage } from './pages/host/ListingFormPage'

const host = (element: ReactNode) => (
  <ProtectedRoute roles={['HOST']}>{element}</ProtectedRoute>
)

export const router = createBrowserRouter([
  {
    path: '/',
    element: <Layout />,
    errorElement: <ErrorPage />,
    children: [
      { index: true, element: <HomePage /> },
      { path: 'search', element: <SearchPage /> },
      { path: 'listings/:id', element: <ListingDetailPage /> },
      {
        path: 'login',
        element: (
          <GuestRoute>
            <LoginPage />
          </GuestRoute>
        ),
      },
      {
        path: 'register',
        element: (
          <GuestRoute>
            <RegisterPage />
          </GuestRoute>
        ),
      },
      {
        path: 'profile',
        element: (
          <ProtectedRoute>
            <ProfilePage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'trips',
        element: (
          <ProtectedRoute>
            <TripsPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'favorites',
        element: (
          <ProtectedRoute>
            <FavoritesPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'host/listings',
        element: host(<HostListingsPage />),
      },
      {
        path: 'host/listings/new',
        element: host(<ListingFormPage />),
      },
      {
        path: 'host/listings/:id/edit',
        element: host(<ListingFormPage />),
      },
      {
        path: 'host/listings/:id/calendar',
        element: host(<HostCalendarPage />),
      },
      {
        path: 'host/bookings',
        element: host(<HostBookingsPage />),
      },
      {
        path: 'admin',
        element: (
          <ProtectedRoute roles={['ADMIN']}>
            <AdminLayout />
          </ProtectedRoute>
        ),
        children: [
          { index: true, element: <AdminDashboardPage /> },
          { path: 'listings', element: <AdminListingsPage /> },
          { path: 'users', element: <AdminUsersPage /> },
          { path: 'bookings', element: <AdminBookingsPage /> },
          { path: 'audit', element: <AdminAuditPage /> },
        ],
      },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
])
