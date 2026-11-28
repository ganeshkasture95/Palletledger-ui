import { createTheme } from '@mui/material/styles'

/**
 * Location status styles. Each status has a colour AND a text label (the brief: colour must not be
 * the only way to understand the state). Text/background pairs meet WCAG AA contrast.
 */
export const STATUS = {
  free: { label: 'Free', text: '#1b5e20', background: '#e8f5e9', border: '#2e7d32' },
  occupied: { label: 'Occupied', text: '#b71c1c', background: '#ffebee', border: '#c62828' },
  transfer: { label: 'Transfer (IN/OUT)', text: '#6d4300', background: '#fff3e0', border: '#e08a00' },
} as const

export type LocationStatus = keyof typeof STATUS

export const theme = createTheme({
  palette: {
    mode: 'light',
    primary: { main: '#1e4fa3' },
    background: { default: '#f5f7fa' },
  },
  shape: { borderRadius: 8 },
  typography: {
    fontFamily: 'system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
    h1: { fontSize: '1.6rem', fontWeight: 700 },
    h2: { fontSize: '1.25rem', fontWeight: 600 },
  },
  components: {
    MuiButton: { styleOverrides: { root: { minHeight: 44, textTransform: 'none', fontWeight: 600 } } },
    MuiListItemButton: { styleOverrides: { root: { minHeight: 44 } } },
  },
})
