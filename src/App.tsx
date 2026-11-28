import { Alert, Container, Stack, Typography } from '@mui/material'
import { useQuery } from '@tanstack/react-query'
import { API_BASE_URL } from './config'

/** Starter screen: proves the UI can reach the API. Replaced by the real app shell. */
export default function App() {
  const health = useQuery({
    queryKey: ['health'],
    queryFn: async () => {
      const res = await fetch(`${API_BASE_URL}/health/`)
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      return (await res.json()) as { status: string }
    },
  })

  return (
    <Container maxWidth="sm" sx={{ py: 6 }}>
      <Stack spacing={2}>
        <Typography variant="h4" component="h1">
          PalletLedger
        </Typography>
        {health.isPending && <Alert severity="info">Connecting to API…</Alert>}
        {health.isError && (
          <Alert severity="error">API unreachable at {API_BASE_URL}</Alert>
        )}
        {health.isSuccess && (
          <Alert severity="success" data-testid="api-status">
            API online
          </Alert>
        )}
      </Stack>
    </Container>
  )
}
