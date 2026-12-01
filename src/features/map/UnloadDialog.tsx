/**
 * Unload = the shuttle returns the pallet to A1 and it leaves stock.
 * Sends the pallet id the user SAW: if the cell changed meanwhile, the API refuses (409)
 * instead of unloading a different pallet.
 */
import { useState } from 'react'
import { Alert, Button, Dialog, DialogActions, DialogContent, DialogContentText, DialogTitle } from '@mui/material'
import { errorMessage } from '../../api/client'
import { useUnloadPallet } from '../../api/warehouse'
import type { PalletDetail } from '../../api/warehouse'
import { useNotify } from '../../app/notifications'

interface Props {
  pallet: PalletDetail | null
  onClose: () => void
  onUnloaded: (code: string) => void
}

export function UnloadDialog({ pallet, onClose, onUnloaded }: Props) {
  const notify = useNotify()
  const unload = useUnloadPallet()
  const [error, setError] = useState<string | null>(null)

  const close = () => {
    setError(null)
    unload.reset()
    onClose()
  }

  const confirm = async () => {
    if (!pallet) return
    setError(null)
    try {
      const result = await unload.mutateAsync({ location: pallet.location, pallet_id: pallet.id })
      notify(`Pallet ${result.pallet.pallet_number} unloaded from ${result.location} to A1.`)
      onUnloaded(result.location)
      close()
    } catch (e) {
      setError(errorMessage(e)) // e.g. "C3 now holds pallet P-2, not the one you selected…"
    }
  }

  return (
    <Dialog open={pallet !== null} onClose={close} aria-labelledby="unload-title" maxWidth="xs" fullWidth>
      <DialogTitle id="unload-title">Unload pallet?</DialogTitle>
      <DialogContent>
        {error ? (
          <Alert severity="error" role="alert">
            {error}
          </Alert>
        ) : (
          pallet && (
            <DialogContentText>
              Unload pallet <strong>{pallet.pallet_number}</strong> ({pallet.product_name}, {pallet.quantity} units) from{' '}
              <strong>{pallet.location}</strong>? The shuttle returns it to A1 and it leaves warehouse stock.
            </DialogContentText>
          )
        )}
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button onClick={close}>{error ? 'Close' : 'Cancel'}</Button>
        {!error && (
          <Button variant="contained" color="error" onClick={() => void confirm()} disabled={unload.isPending}>
            {unload.isPending ? 'Unloading…' : 'Unload pallet'}
          </Button>
        )}
      </DialogActions>
    </Dialog>
  )
}
