/**
 * Admin user management. Mirrors the API's guards in the UI (own account and admin accounts
 * can't be changed here); the API enforces them regardless.
 */
import { useState } from 'react'
import {
  Alert,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  MenuItem,
  Paper,
  Skeleton,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Tooltip,
} from '@mui/material'
import PersonAddOutlined from '@mui/icons-material/PersonAddOutlined'
import { ApiError, errorMessage } from '../../api/client'
import type { User } from '../../api/types'
import { useCreateUser, useSetPassword, useUpdateUser, useUsers } from '../../api/users'
import type { AssignableRole } from '../../api/users'
import { useNotify } from '../../app/notifications'
import { ROLE_LABEL } from '../../auth/permissions'
import { useAuth } from '../../auth/useAuth'
import { formatDateTime } from '../../lib/format'
import { useIsDesktop } from '../../lib/useIsDesktop'
import { PageHeader } from '../../pages/PageHeader'

const PASSWORD_HINT = '12–128 characters, no spaces, not too common or similar to the username.'

function lockedReason(target: User, me: User | null): string | null {
  if (me && target.id === me.id) return "You can't change your own role or access."
  if (target.role === 'ADMIN') return "Admin accounts can't be changed here."
  return null
}

function CreateUserDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const isDesktop = useIsDesktop()
  const notify = useNotify()
  const create = useCreateUser()
  const [username, setUsername] = useState('')
  const [role, setRole] = useState<AssignableRole>('TECHNICIAN')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<ApiError | Error | null>(null)
  const fieldError = (field: string) => (error instanceof ApiError ? error.fields[field]?.[0] : undefined)

  const close = () => {
    setUsername('')
    setPassword('')
    setRole('TECHNICIAN')
    setError(null)
    onClose()
  }
  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    setError(null)
    try {
      const user = await create.mutateAsync({ username, role, password })
      notify(`User ${user.username} created as ${ROLE_LABEL[user.role]}.`)
      close()
    } catch (e) {
      setError(e instanceof Error ? e : new Error(errorMessage(e)))
    }
  }

  return (
    <Dialog open={open} onClose={close} fullScreen={!isDesktop} fullWidth maxWidth="xs" aria-labelledby="create-user-title">
      <DialogTitle id="create-user-title">Add user</DialogTitle>
      <form onSubmit={submit} noValidate>
        <DialogContent dividers>
          <Stack spacing={2}>
            {error && (
              <Alert severity="error" role="alert">
                {error.message}
              </Alert>
            )}
            <TextField
              label="Username"
              value={username}
              autoFocus
              onChange={(e) => setUsername(e.target.value)}
              error={Boolean(fieldError('username'))}
              helperText={fieldError('username') ?? '3–30 characters: letters, numbers, dot, dash or underscore.'}
            />
            <TextField select label="Role" value={role} onChange={(e) => setRole(e.target.value as AssignableRole)}>
              <MenuItem value="TECHNICIAN">Technician (load and unload)</MenuItem>
              <MenuItem value="AUDITOR">Auditor (read-only, dashboard)</MenuItem>
            </TextField>
            <TextField
              label="Initial password"
              type="password"
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              error={Boolean(fieldError('password'))}
              helperText={fieldError('password') ?? PASSWORD_HINT}
            />
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, py: 2 }}>
          <Button onClick={close}>Cancel</Button>
          <Button type="submit" variant="contained" disabled={create.isPending}>
            {create.isPending ? 'Creating…' : 'Create user'}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  )
}

function ResetPasswordDialog({ user, onClose }: { user: User | null; onClose: () => void }) {
  const notify = useNotify()
  const setPasswordMutation = useSetPassword()
  const [password, setPassword] = useState('')
  const [error, setError] = useState<ApiError | Error | null>(null)
  const close = () => {
    setPassword('')
    setError(null)
    onClose()
  }
  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!user) return
    try {
      await setPasswordMutation.mutateAsync({ id: user.id, password })
      notify(`Password for ${user.username} reset. Their existing sessions were ended.`)
      close()
    } catch (e) {
      setError(e instanceof Error ? e : new Error(errorMessage(e)))
    }
  }
  const fieldMessage = error instanceof ApiError ? error.fields.password?.[0] : undefined
  return (
    <Dialog open={user !== null} onClose={close} fullWidth maxWidth="xs" aria-labelledby="reset-title">
      <DialogTitle id="reset-title">Reset password for {user?.username}</DialogTitle>
      <form onSubmit={submit} noValidate>
        <DialogContent dividers>
          <Stack spacing={2}>
            {error && !fieldMessage && <Alert severity="error">{error.message}</Alert>}
            <TextField
              label="New password"
              type="password"
              autoComplete="new-password"
              autoFocus
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              error={Boolean(fieldMessage)}
              helperText={fieldMessage ?? PASSWORD_HINT}
            />
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, py: 2 }}>
          <Button onClick={close}>Cancel</Button>
          <Button type="submit" variant="contained" disabled={setPasswordMutation.isPending}>
            Reset password
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  )
}

export function UsersPage() {
  const { user: me } = useAuth()
  const notify = useNotify()
  const users = useUsers()
  const update = useUpdateUser()
  const [createOpen, setCreateOpen] = useState(false)
  const [resetFor, setResetFor] = useState<User | null>(null)
  const [accessFor, setAccessFor] = useState<User | null>(null)

  const changeRole = async (target: User, role: AssignableRole) => {
    try {
      await update.mutateAsync({ id: target.id, role })
      notify(`${target.username} is now ${ROLE_LABEL[role]}.`)
    } catch (e) {
      notify(errorMessage(e), 'error')
    }
  }
  const toggleAccess = async () => {
    if (!accessFor) return
    const restoring = !accessFor.is_active
    try {
      await update.mutateAsync({ id: accessFor.id, is_active: restoring })
      notify(restoring ? `Access restored for ${accessFor.username}.` : `Access removed for ${accessFor.username}.`)
    } catch (e) {
      notify(errorMessage(e), 'error')
    }
    setAccessFor(null)
  }

  return (
    <>
      <PageHeader
        title="Users"
        subtitle="Create users, assign auditor or technician roles, reset passwords, remove access"
        actions={
          <Button variant="contained" startIcon={<PersonAddOutlined />} onClick={() => setCreateOpen(true)}>
            Add user
          </Button>
        }
      />
      {users.isError && <Alert severity="error">{errorMessage(users.error)}</Alert>}
      {users.isPending && <Skeleton variant="rounded" height={260} />}
      {users.data && (
        <Paper variant="outlined">
          <TableContainer sx={{ overflowX: 'auto' }}>
            <Table aria-label="Users">
              <TableHead>
                <TableRow>
                  <TableCell>Username</TableCell>
                  <TableCell>Role</TableCell>
                  <TableCell>Status</TableCell>
                  <TableCell>Last login</TableCell>
                  <TableCell align="right">Actions</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {users.data.map((u) => {
                  const locked = lockedReason(u, me)
                  return (
                    <TableRow key={u.id} data-testid={`user-row-${u.username}`}>
                      <TableCell sx={{ fontWeight: 600 }}>{u.username}</TableCell>
                      <TableCell sx={{ minWidth: 150 }}>
                        {locked ? (
                          ROLE_LABEL[u.role]
                        ) : (
                          <TextField
                            select
                            size="small"
                            value={u.role}
                            onChange={(e) => void changeRole(u, e.target.value as AssignableRole)}
                            slotProps={{ htmlInput: { 'aria-label': `Role of ${u.username}` } }}
                          >
                            <MenuItem value="TECHNICIAN">Technician</MenuItem>
                            <MenuItem value="AUDITOR">Auditor</MenuItem>
                          </TextField>
                        )}
                      </TableCell>
                      <TableCell>
                        <Chip
                          size="small"
                          label={u.is_active ? 'Active' : 'Access removed'}
                          color={u.is_active ? 'success' : 'default'}
                          variant="outlined"
                        />
                      </TableCell>
                      <TableCell sx={{ whiteSpace: 'nowrap' }}>{formatDateTime(u.last_login)}</TableCell>
                      <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
                        <Button size="small" onClick={() => setResetFor(u)}>
                          Reset password
                        </Button>
                        <Tooltip title={locked ?? ''}>
                          <span>
                            <Button
                              size="small"
                              color={u.is_active ? 'error' : 'primary'}
                              disabled={Boolean(locked)}
                              onClick={() => setAccessFor(u)}
                            >
                              {u.is_active ? 'Remove access' : 'Restore access'}
                            </Button>
                          </span>
                        </Tooltip>
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          </TableContainer>
        </Paper>
      )}

      <CreateUserDialog open={createOpen} onClose={() => setCreateOpen(false)} />
      <ResetPasswordDialog user={resetFor} onClose={() => setResetFor(null)} />
      <Dialog open={accessFor !== null} onClose={() => setAccessFor(null)} aria-labelledby="access-title">
        <DialogTitle id="access-title">
          {accessFor?.is_active ? `Remove access for ${accessFor.username}?` : `Restore access for ${accessFor?.username}?`}
        </DialogTitle>
        <DialogContent>
          <DialogContentText>
            {accessFor?.is_active
              ? 'They will be logged out immediately and can no longer log in. Their history stays in the records.'
              : 'They will be able to log in again with their current password.'}
          </DialogContentText>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => setAccessFor(null)}>Cancel</Button>
          <Button
            variant="contained"
            color={accessFor?.is_active ? 'error' : 'primary'}
            onClick={() => void toggleAccess()}
            disabled={update.isPending}
          >
            {accessFor?.is_active ? 'Remove access' : 'Restore access'}
          </Button>
        </DialogActions>
      </Dialog>
    </>
  )
}
