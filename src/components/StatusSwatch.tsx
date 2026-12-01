import { Box, Stack, Typography } from '@mui/material'
import { STATUS } from '../app/theme'
import type { LocationStatus } from '../app/theme'

export function StatusSwatch({ status, label }: { status: LocationStatus; label?: string }) {
  const s = STATUS[status]
  return (
    <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
      <Box
        aria-hidden
        sx={{ width: 22, height: 22, borderRadius: 1, border: 2, borderColor: s.border, bgcolor: s.background }}
      />
      <Typography variant="body2">{label ?? s.label}</Typography>
    </Stack>
  )
}
