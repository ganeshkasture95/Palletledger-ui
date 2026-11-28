import { useSyncExternalStore } from 'react'
import { Alert } from '@mui/material'
import { getConnectivity, subscribeConnectivity } from '../api/client'

/** Shown while API requests fail at the network level; disappears as soon as one succeeds again. */
export function ConnectionBanner() {
  const connectivity = useSyncExternalStore(subscribeConnectivity, getConnectivity)
  if (connectivity === 'online') return null
  return (
    <Alert severity="warning" role="status" sx={{ mb: 2 }}>
      Connection lost. Showing the last known data and retrying automatically…
    </Alert>
  )
}
