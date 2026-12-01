/**
 * Login. Copes with a sleeping free-tier server:
 * - pings /health/ as soon as the page opens (starts waking the server while the user types),
 * - shows a server status chip,
 * - after 3 s without an answer explains that the server is waking up (login waits up to 90 s).
 */
import { useEffect, useState } from 'react'
import {
  Alert,
  Box,
  Button,
  Chip,
  IconButton,
  InputAdornment,
  Paper,
  Stack,
  TextField,
  Typography,
} from '@mui/material'
import Visibility from '@mui/icons-material/Visibility'
import VisibilityOff from '@mui/icons-material/VisibilityOff'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useQuery } from '@tanstack/react-query'
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { checkHealth, errorMessage } from '../api/client'
import { useAuth } from '../auth/useAuth'

const WAKING_AFTER_MS = 3000

const schema = z.object({
  username: z.string().trim().min(1, 'Enter your username.'),
  password: z.string().min(1, 'Enter your password.'),
})
type LoginForm = z.infer<typeof schema>

const REASON_MESSAGES: Record<string, { severity: 'warning' | 'info'; text: string }> = {
  'session-ended': { severity: 'warning', text: 'Your session has ended. Please log in again.' },
  'logged-out': { severity: 'info', text: 'You have been logged out.' },
}

/** Only allow redirects inside this app (no "//evil.example"). */
function safeNext(value: string | null): string {
  return value && value.startsWith('/') && !value.startsWith('//') ? value : '/map'
}

/** True once `active` has been continuously true for `ms`. */
function useTakingLong(active: boolean, ms = WAKING_AFTER_MS): boolean {
  const [long, setLong] = useState(false)
  const [wasActive, setWasActive] = useState(active)
  if (wasActive !== active) {
    // Reset while rendering when `active` flips (React's "adjust state on prop change" pattern).
    setWasActive(active)
    setLong(false)
  }
  useEffect(() => {
    if (!active) return
    const timer = setTimeout(() => setLong(true), ms)
    return () => clearTimeout(timer)
  }, [active, ms])
  return active && long
}

function ServerStatus() {
  const health = useQuery({ queryKey: ['health'], queryFn: () => checkHealth(), retry: 1, staleTime: 60_000 })
  const waking = useTakingLong(health.isFetching && !health.isSuccess)

  if (health.isSuccess) return <Chip data-testid="server-status" color="success" variant="outlined" size="small" label="Server online" />
  if (health.isError)
    return (
      <Chip
        data-testid="server-status"
        color="error"
        variant="outlined"
        size="small"
        label="Server unreachable · retry"
        onClick={() => void health.refetch()}
      />
    )
  return (
    <Chip
      data-testid="server-status"
      variant="outlined"
      size="small"
      label={waking ? 'Waking up server…' : 'Checking server…'}
    />
  )
}

export function LoginPage() {
  const { status, login } = useAuth()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const next = safeNext(params.get('next'))
  const reason = REASON_MESSAGES[params.get('reason') ?? '']
  const [showPassword, setShowPassword] = useState(false)

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<LoginForm>({ resolver: zodResolver(schema), defaultValues: { username: '', password: '' } })
  const slowLogin = useTakingLong(isSubmitting)

  if (status === 'authenticated') return <Navigate to={next} replace />

  const onSubmit = async (values: LoginForm) => {
    try {
      await login(values.username, values.password)
      navigate(next, { replace: true })
    } catch (error) {
      setError('root', { message: errorMessage(error) })
    }
  }

  return (
    <Box sx={{ minHeight: '100vh', display: 'grid', placeItems: 'center', p: 2, bgcolor: 'background.default' }}>
      <Paper component="main" variant="outlined" sx={{ p: { xs: 3, sm: 4 }, width: '100%', maxWidth: 420 }}>
        <Stack spacing={2.5}>
          <Box>
            <Stack direction="row" sx={{ alignItems: 'center', justifyContent: 'space-between', gap: 1 }}>
              <Typography variant="h1">PalletLedger</Typography>
              <ServerStatus />
            </Stack>
            <Typography color="text.secondary" sx={{ mt: 0.5 }}>
              Warehouse management · log in to continue
            </Typography>
          </Box>

          {reason && !isSubmitting && (
            <Alert severity={reason.severity} role="status">
              {reason.text}
            </Alert>
          )}
          {errors.root?.message && (
            <Alert severity="error" role="alert">
              {errors.root.message}
            </Alert>
          )}
          {slowLogin && (
            <Alert severity="info" role="status">
              Waking up the server. Free hosting sleeps when idle; this can take up to a minute.
            </Alert>
          )}

          <Stack component="form" spacing={2} noValidate onSubmit={handleSubmit(onSubmit)}>
            <TextField
              label="Username"
              autoComplete="username"
              autoFocus
              fullWidth
              {...register('username')}
              error={Boolean(errors.username)}
              helperText={errors.username?.message}
            />
            <TextField
              label="Password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              fullWidth
              {...register('password')}
              error={Boolean(errors.password)}
              helperText={errors.password?.message}
              slotProps={{
                input: {
                  endAdornment: (
                    <InputAdornment position="end">
                      <IconButton
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        onClick={() => setShowPassword((v) => !v)}
                        edge="end"
                      >
                        {showPassword ? <VisibilityOff /> : <Visibility />}
                      </IconButton>
                    </InputAdornment>
                  ),
                },
              }}
            />
            <Button type="submit" variant="contained" size="large" disabled={isSubmitting}>
              {isSubmitting ? 'Logging in…' : 'Log in'}
            </Button>
          </Stack>
        </Stack>
      </Paper>
    </Box>
  )
}
