
import { Navigate, Outlet, useLocation } from 'react-router-dom'
import useAuth from '../hooks/useAuth'

// Pages in sidebar order. A user without a page's permission is sent
// to the first page they are allowed to open (not always Dashboard).
const PAGES = [
  ['dashboard', '/dashboard'],
  ['products', '/products'],
  ['units', '/units'],
  ['products_in', '/entry'],
  ['billing', '/billing'],
  ['stock', '/stock'],
  ['reports', '/reports'],
]

export default function ProtectedRoute({
  adminOnly = false,
  requiredPermission = null
}) {
  const {
    isAuthenticated,
    isAdmin,
    user,
    loading
  } = useAuth()

  const location = useLocation()

  if (loading) {
    return (
      <div className="page-loading">
        <span
          className="spinner"
          style={{ width: 32, height: 32 }}
        />
      </div>
    )
  }

  if (!isAuthenticated) {
    return (
      <Navigate
        to="/login"
        replace
        state={{ from: location }}
      />
    )
  }

  // Settings and other Admin-only routes
  const firstAllowed =
    PAGES.find(([permission]) => user?.permissions?.[permission] === true)?.[1] ?? null

  // No page allowed at all: show a message instead of redirecting in a loop.
  const fallback = firstAllowed
    ? <Navigate to={firstAllowed} replace />
    : <p style={{ padding: 24 }}>No pages have been assigned to your account. Please contact the admin.</p>

  if (adminOnly && !isAdmin) {
    return fallback
  }

  // Individual page permissions
  if (
    requiredPermission &&
    !isAdmin &&
    user?.permissions?.[requiredPermission] !== true
  ) {
    return fallback
  }

  return <Outlet />
}
