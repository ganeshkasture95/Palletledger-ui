import { useEffect, useState } from 'react'
import { Alert, Box, Button, Chip, Paper, Skeleton, Stack, Typography } from '@mui/material'
import AddBoxOutlined from '@mui/icons-material/AddBoxOutlined'
import { errorMessage } from '../../api/client'
import { useWarehouse } from '../../api/warehouse'
import type { PalletDetail } from '../../api/warehouse'
import { can } from '../../auth/permissions'
import { useAuth } from '../../auth/useAuth'
import { formatTime } from '../../lib/format'
import { PageHeader } from '../../pages/PageHeader'
import { StatusSwatch } from '../../components/StatusSwatch'
import { CellDetailsPanel } from './CellDetailsPanel'
import { LoadDialog } from './LoadDialog'
import { UnloadDialog } from './UnloadDialog'
import { WarehouseGrid } from './WarehouseGrid'

export function MapPage() {
  const { user } = useAuth()
  const canOperate = can(user, 'operateStock')
  const warehouse = useWarehouse()
  const [selected, setSelected] = useState<string | null>(null)
  const [loadOpen, setLoadOpen] = useState(false)
  const [loadAt, setLoadAt] = useState<string | null>(null)
  const [unloading, setUnloading] = useState<PalletDetail | null>(null)
  const [highlighted, setHighlighted] = useState<string | null>(null)

  useEffect(() => {
    if (!highlighted) return
    const timer = setTimeout(() => setHighlighted(null), 3000)
    return () => clearTimeout(timer)
  }, [highlighted])

  const data = warehouse.data
  const freeCodes = (data?.cells ?? []).filter((c) => c.kind === 'STORAGE' && !c.pallet).map((c) => c.code)

  const openLoad = (code: string | null) => {
    setLoadAt(code)
    setSelected(null)
    setLoadOpen(true)
  }

  return (
    <>
      <PageHeader
        title="Warehouse map"
        subtitle="5×5 floor · A1 is the transfer point"
        actions={
          canOperate && (
            <Button
              variant="contained"
              startIcon={<AddBoxOutlined />}
              onClick={() => openLoad(null)}
              disabled={!data || freeCodes.length === 0}
            >
              Load pallet
            </Button>
          )
        }
      />

      {warehouse.isError && !data && <Alert severity="error">{errorMessage(warehouse.error)}</Alert>}

      {data && (
        <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap', mb: 2, alignItems: 'center' }}>
          <Chip label={`${data.summary.occupied} occupied`} data-testid="summary-occupied" />
          <Chip label={`${data.summary.free} free`} />
          <Chip label={`${data.summary.capacity} storage locations`} variant="outlined" />
          <Typography variant="body2" color="text.secondary" data-testid="map-updated" sx={{ ml: { sm: 1 } }}>
            ● Live · updated {formatTime(warehouse.dataUpdatedAt)}
          </Typography>
          {freeCodes.length === 0 && (
            <Alert severity="warning" role="status" sx={{ width: "100%" }}>
              The warehouse is full. Unload a pallet before loading another.
            </Alert>
          )}
        </Stack>
      )}

      <Stack direction="row" spacing={3} useFlexGap sx={{ flexWrap: 'wrap', mb: 2 }} aria-label="Legend">
        <StatusSwatch status="free" label="Free storage" />
        <StatusSwatch status="occupied" label="Occupied (pallet number shown)" />
        <StatusSwatch status="transfer" label="Transfer point A1" />
      </Stack>

      <Paper variant="outlined" sx={{ p: { xs: 1.5, sm: 2.5 } }}>
        {data ? (
          <WarehouseGrid cells={data.cells} selected={selected} highlighted={highlighted} onSelect={setSelected} />
        ) : (
          <Box sx={{ maxWidth: 760 }}>
            <Skeleton variant="rounded" height={420} />
          </Box>
        )}
        <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1.5 }}>
          Select a location to see its details{canOperate ? ', load or unload' : ''}. The map refreshes every 3 seconds.
        </Typography>
      </Paper>

      <CellDetailsPanel
        code={selected}
        canOperate={canOperate}
        onClose={() => setSelected(null)}
        onUnload={(pallet) => setUnloading(pallet)}
        onLoadHere={(code) => openLoad(code)}
      />
      <LoadDialog
        open={loadOpen}
        freeCodes={freeCodes}
        initialLocation={loadAt}
        onClose={() => setLoadOpen(false)}
        onLoaded={(code) => setHighlighted(code)}
      />
      <UnloadDialog
        pallet={unloading}
        onClose={() => setUnloading(null)}
        onUnloaded={(code) => {
          setSelected(null)
          setHighlighted(code)
        }}
      />
    </>
  )
}
