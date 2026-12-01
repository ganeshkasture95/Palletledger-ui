import { Alert, Box, Chip, LinearProgress, Paper, Skeleton, Stack, Typography } from '@mui/material'
import { errorMessage } from '../../api/client'
import { useShuttle } from '../../api/warehouse'
import type { Shuttle } from '../../api/warehouse'
import { formatDateTime } from '../../lib/format'
import { PageHeader } from '../../pages/PageHeader'

const STATUS_COLOR: Record<Shuttle['status'], 'success' | 'info' | 'warning' | 'default'> = {
  IDLE: 'success',
  BUSY: 'info',
  CHARGING: 'warning',
  OFFLINE: 'default',
}

export function ShuttlePage() {
  const shuttle = useShuttle()
  const s = shuttle.data

  return (
    <>
      <PageHeader title="Shuttle" subtitle="Moves pallets between transfer point A1 and the storage locations" />
      {shuttle.isError && !s && <Alert severity="error">{errorMessage(shuttle.error)}</Alert>}
      {!s && shuttle.isPending && <Skeleton variant="rounded" height={220} sx={{ maxWidth: 520 }} />}
      {s && (
        <Paper variant="outlined" sx={{ p: 3, maxWidth: 520 }} data-testid="shuttle-card">
          <Stack spacing={2.5}>
            <Box>
              <Typography variant="body2" color="text.secondary">
                Identifier
              </Typography>
              <Typography variant="h2" component="p">
                {s.identifier}
              </Typography>
            </Box>
            <Box>
              <Typography variant="body2" color="text.secondary" gutterBottom>
                Status
              </Typography>
              <Chip label={s.status.charAt(0) + s.status.slice(1).toLowerCase()} color={STATUS_COLOR[s.status]} />
            </Box>
            <Box>
              <Stack direction="row" sx={{ justifyContent: 'space-between' }}>
                <Typography variant="body2" color="text.secondary">
                  Battery
                </Typography>
                <Typography variant="body2" sx={{ fontWeight: 700 }} data-testid="shuttle-battery">
                  {s.battery_percent}%
                </Typography>
              </Stack>
              <LinearProgress
                variant="determinate"
                value={s.battery_percent}
                aria-label={`Battery ${s.battery_percent} percent`}
                color={s.battery_percent < 20 ? 'error' : s.battery_percent < 50 ? 'warning' : 'success'}
                sx={{ height: 10, borderRadius: 5, mt: 0.5 }}
              />
            </Box>
            <Typography variant="body2" color="text.secondary">
              Last operation: {s.last_operation_at ? formatDateTime(s.last_operation_at) : 'none yet'}
            </Typography>
            <Typography variant="caption" color="text.secondary">
              Values are read from the database. Status editing, battery simulation and hardware communication are
              out of scope.
            </Typography>
          </Stack>
        </Paper>
      )}
    </>
  )
}
