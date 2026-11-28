/** Temporary screens: routing, guards and the shell work now; the real screens arrive next. */
import { Box, Paper, Stack, Typography } from '@mui/material'
import { STATUS } from '../app/theme'
import type { LocationStatus } from '../app/theme'
import { PageHeader } from './PageHeader'

function ComingNext({ text }: { text: string }) {
  return (
    <Paper variant="outlined" sx={{ p: 3 }}>
      <Typography color="text.secondary">{text}</Typography>
    </Paper>
  )
}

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

export function MapPage() {
  return (
    <>
      <PageHeader title="Warehouse map" subtitle="5×5 floor · A1 is the transfer point" />
      <Stack direction="row" spacing={3} useFlexGap sx={{ flexWrap: 'wrap', mb: 2 }} aria-label="Legend">
        <StatusSwatch status="free" label="Free storage" />
        <StatusSwatch status="occupied" label="Occupied (pallet number shown)" />
        <StatusSwatch status="transfer" label="Transfer point A1" />
      </Stack>
      <ComingNext text="The interactive map with load and unload arrives in the next build step." />
    </>
  )
}

export function ShuttlePage() {
  return (
    <>
      <PageHeader title="Shuttle" subtitle="Identifier, status and battery" />
      <ComingNext text="Shuttle status arrives in the next build step." />
    </>
  )
}

export function DashboardPage() {
  return (
    <>
      <PageHeader title="Dashboard" subtitle="Occupancy now and over the past 7 days" />
      <ComingNext text="The auditor dashboard arrives in the next build step." />
    </>
  )
}

export function UsersPage() {
  return (
    <>
      <PageHeader title="Users" subtitle="Create users, change roles, reset passwords, remove access" />
      <ComingNext text="User management arrives in the next build step." />
    </>
  )
}
