import {
  Alert,
  Box,
  Paper,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material'
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { errorMessage } from '../../api/client'
import { useDashboard } from '../../api/warehouse'
import type { Dashboard } from '../../api/warehouse'
import { STATUS } from '../../app/theme'
import { formatDateTime, formatDay, formatNumber } from '../../lib/format'
import { PageHeader } from '../../pages/PageHeader'

function Tile({ label, value, color }: { label: string; value: string; color?: string }) {
  return (
    <Paper variant="outlined" sx={{ p: 2 }}>
      <Typography variant="body2" color="text.secondary">
        {label}
      </Typography>
      <Typography sx={{ fontSize: '1.8rem', fontWeight: 700, color }}>{value}</Typography>
    </Paper>
  )
}

function OccupancyChart({ history, definition }: { history: Dashboard['history']; definition: string }) {
  const data = history.map((h) => ({
    label: h.is_today ? 'Today (live)' : formatDay(h.date),
    Occupied: h.occupied,
    Free: h.free,
  }))
  const today = history[history.length - 1]
  return (
    <Paper variant="outlined" sx={{ p: { xs: 1.5, sm: 2.5 } }}>
      <Typography variant="h2" gutterBottom>
        Occupancy over the past 7 days
      </Typography>
      <Box sx={{ width: '100%', height: 300 }} aria-hidden>
        <ResponsiveContainer>
          <BarChart data={data} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} />
            <XAxis dataKey="label" tick={{ fontSize: 12 }} interval={0} />
            <YAxis domain={[0, 24]} ticks={[0, 6, 12, 18, 24]} allowDecimals={false} />
            <Tooltip />
            <Legend />
            <Bar dataKey="Occupied" stackId="a" fill={STATUS.occupied.border} />
            <Bar dataKey="Free" stackId="a" fill={STATUS.free.border} />
          </BarChart>
        </ResponsiveContainer>
      </Box>
      {/* Text alternative of the chart (screen readers, and the exact numbers). */}
      <Typography variant="body2" sx={{ mt: 1 }} data-testid="history-values">
        {history.map((h) => `${h.is_today ? 'Today' : formatDay(h.date)}: ${h.occupied} occupied`).join(' · ')}
      </Typography>
      {today && (
        <Typography variant="body2" sx={{ mt: 0.5, fontWeight: 600 }} data-testid="history-today">
          Today (live): {today.occupied} occupied, {today.free} free
        </Typography>
      )}
      <Alert severity="info" variant="outlined" role="note" sx={{ mt: 2 }} data-testid="history-definition">
        <strong>How daily values are defined:</strong> {definition}
      </Alert>
    </Paper>
  )
}

export function DashboardPage() {
  const dashboard = useDashboard()
  const d = dashboard.data

  return (
    <>
      <PageHeader title="Dashboard" subtitle="Occupancy now and over the past 7 days · India time" />
      {dashboard.isError && !d && <Alert severity="error">{errorMessage(dashboard.error)}</Alert>}
      {!d && dashboard.isPending && <Skeleton variant="rounded" height={420} />}
      {d && (
        <Box sx={{ display: 'grid', gap: 2.5 }}>
          <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr 1fr', md: 'repeat(4, 1fr)' } }}>
            <Tile label="Occupied" value={String(d.current.occupied)} color={STATUS.occupied.text} />
            <Tile label="Free" value={String(d.current.free)} color={STATUS.free.text} />
            <Tile label="Storage capacity" value={String(d.current.capacity)} />
            <Tile label="Occupancy" value={`${d.current.occupancy_percent}%`} />
          </Box>

          <OccupancyChart history={d.history} definition={d.history_definition} />

          <Paper variant="outlined" sx={{ p: { xs: 1.5, sm: 2.5 } }}>
            <Typography variant="h2" gutterBottom>
              Pallets in stock ({d.in_stock.length})
            </Typography>
            <TableContainer sx={{ overflowX: 'auto' }}>
              <Table size="small" aria-label="Pallets in stock">
                <TableHead>
                  <TableRow>
                    <TableCell>Location</TableCell>
                    <TableCell>Pallet</TableCell>
                    <TableCell>Barcode</TableCell>
                    <TableCell>Product</TableCell>
                    <TableCell align="right">Units on pallet</TableCell>
                    <TableCell>Loaded</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {d.in_stock.map((p) => (
                    <TableRow key={p.id}>
                      <TableCell sx={{ fontWeight: 700 }}>{p.location}</TableCell>
                      <TableCell>{p.pallet_number}</TableCell>
                      <TableCell>{p.barcode}</TableCell>
                      <TableCell>{p.product_name}</TableCell>
                      <TableCell align="right">{formatNumber(p.quantity)}</TableCell>
                      <TableCell sx={{ whiteSpace: 'nowrap' }}>
                        {formatDateTime(p.loaded_at)} · {p.loaded_by}
                      </TableCell>
                    </TableRow>
                  ))}
                  {d.in_stock.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={6}>The warehouse is empty.</TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </TableContainer>
          </Paper>

          <Paper variant="outlined" sx={{ p: { xs: 1.5, sm: 2.5 } }}>
            <Typography variant="h2" gutterBottom>
              Recent activity
            </Typography>
            {d.recent_movements.map((m) => (
              <Typography key={m.id} variant="body2" sx={{ py: 0.5 }}>
                <strong>{m.type === 'LOAD' ? 'Loaded' : 'Unloaded'}</strong> {m.pallet_number} ({m.product_name})
                {m.type === 'LOAD' ? ' into ' : ' from '}
                <strong>{m.location}</strong> · {formatDateTime(m.created_at)} · {m.performed_by}
              </Typography>
            ))}
          </Paper>
        </Box>
      )}
    </>
  )
}
