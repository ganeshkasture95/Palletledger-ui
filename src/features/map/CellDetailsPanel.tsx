import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Divider,
  Drawer,
  IconButton,
  List,
  ListItem,
  ListItemText,
  Stack,
  Typography,
} from '@mui/material'
import CloseIcon from '@mui/icons-material/Close'
import { errorMessage } from '../../api/client'
import { useLocationDetail } from '../../api/warehouse'
import type { PalletDetail } from '../../api/warehouse'
import { STATUS } from '../../app/theme'
import { formatDateTime, formatNumber } from '../../lib/format'
import { useIsDesktop } from '../../lib/useIsDesktop'

interface Props {
  code: string | null
  canOperate: boolean
  onClose: () => void
  onUnload: (pallet: PalletDetail) => void
  onLoadHere: (code: string) => void
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <Box sx={{ display: 'grid', gridTemplateColumns: '120px 1fr', gap: 1, py: 0.5 }}>
      <Typography variant="body2" color="text.secondary">
        {label}
      </Typography>
      <Typography variant="body2" sx={{ fontWeight: 600, wordBreak: 'break-word' }}>
        {value}
      </Typography>
    </Box>
  )
}

/** Details of one location: side panel on desktop, bottom sheet on phones. */
export function CellDetailsPanel({ code, canOperate, onClose, onUnload, onLoadHere }: Props) {
  const isDesktop = useIsDesktop()
  const detail = useLocationDetail(code)
  const data = detail.data
  const pallet = data?.pallet ?? null

  return (
    <Drawer
      anchor={isDesktop ? 'right' : 'bottom'}
      sx={{ zIndex: (t) => t.zIndex.appBar + 1 }} // above the top bar, so the header + close button are visible
      open={code !== null}
      onClose={onClose}
      slotProps={{ paper: { sx: { width: isDesktop ? 400 : '100%', maxHeight: isDesktop ? '100%' : '85vh' } } }}
    >
      <Box role="region" aria-label={`Location ${code ?? ''} details`} sx={{ p: 3 }}>
        <Stack direction="row" sx={{ alignItems: 'center', justifyContent: 'space-between', mb: 2 }}>
          <Typography variant="h2">Location {code}</Typography>
          <IconButton aria-label="Close details" onClick={onClose}>
            <CloseIcon />
          </IconButton>
        </Stack>

        {detail.isPending && <CircularProgress size={28} />}
        {detail.isError && <Alert severity="error">{errorMessage(detail.error)}</Alert>}

        {data && data.location.kind === 'TRANSFER' && (
          <Alert severity="info" role="note" sx={{ bgcolor: STATUS.transfer.background, color: STATUS.transfer.text }}>
            A1 is the transfer point. Pallets are formed here and pass through on the way in and out; nothing is stored
            here.
          </Alert>
        )}

        {data && data.location.kind === 'STORAGE' && !pallet && (
          <Stack spacing={2}>
            <Alert severity="success" icon={false} role="note" sx={{ bgcolor: STATUS.free.background, color: STATUS.free.text }}>
              Free storage location.
            </Alert>
            {canOperate && code && (
              <Button variant="contained" onClick={() => onLoadHere(code)}>
                Load a pallet here
              </Button>
            )}
          </Stack>
        )}

        {pallet && (
          <Stack spacing={2}>
            <Box>
              <Row label="Pallet number" value={pallet.pallet_number} />
              <Row label="Barcode" value={pallet.barcode} />
              <Row label="Product" value={pallet.product_name} />
              <Row label="Quantity" value={`${formatNumber(pallet.quantity)} units on this pallet`} />
              <Row label="Location" value={pallet.location} />
              <Row label="Loaded" value={`${formatDateTime(pallet.loaded_at)} by ${pallet.loaded_by}`} />
            </Box>
            {canOperate && (
              <Button variant="contained" color="error" onClick={() => onUnload(pallet)}>
                Unload
              </Button>
            )}
          </Stack>
        )}

        {data && data.recent_movements.length > 0 && (
          <>
            <Divider sx={{ my: 2 }} />
            <Typography variant="subtitle2" gutterBottom>
              Recent activity here
            </Typography>
            <List dense disablePadding>
              {data.recent_movements.map((m) => (
                <ListItem key={m.id} disableGutters>
                  <ListItemText
                    primary={`${m.type === 'LOAD' ? 'Loaded' : 'Unloaded'} ${m.pallet_number}`}
                    secondary={`${formatDateTime(m.created_at)} · ${m.performed_by}`}
                  />
                </ListItem>
              ))}
            </List>
          </>
        )}
      </Box>
    </Drawer>
  )
}
