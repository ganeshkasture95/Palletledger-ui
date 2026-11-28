import { Box, CircularProgress } from '@mui/material'
import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { ForbiddenPage } from '../pages/ForbiddenPage'
import { can } from './permissions'
import type { Capability } from './permissions'
import { useAuth } from './useAuth'

export function FullPageSpinner({ label = 'Loading…' }: { label?: string }) {
  return (
    <Box sx={{ minHeight: '60vh', display: 'grid', placeItems: 'center' }} role="status" aria-label={label}>
      <CircularProgress />
    </Box>
  )
}

/**
 * Logged-in users only. The ONE place that redirects to the login page:
 * - the session just ended (logout / revoked) -> /login?reason=<why>
 * - never logged in                         -> /login?next=<where they wanted to go>
 */
export function RequireAuth() {
  const { status, endReason } = useAuth()
  const location = useLocation()
  if (status === 'loading') return <FullPageSpinner />
  if (status === 'anonymous') {
    if (endReason) return <Navigate to={`/login?reason=${endReason}`} replace />
    const next = encodeURIComponent(location.pathname + location.search)
    return <Navigate to={`/login?next=${next}`} replace />
  }
  return <Outlet />
}

/** Wrong role: explain with a 403 page instead of silently redirecting (the server enforces it anyway). */
export function RequireCapability({ capability }: { capability: Capability }) {
  const { user } = useAuth()
  return can(user, capability) ? <Outlet /> : <ForbiddenPage capability={capability} />
}
