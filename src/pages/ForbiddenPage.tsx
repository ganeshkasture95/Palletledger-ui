import { Button, Paper, Typography } from '@mui/material'
import { Link as RouterLink } from 'react-router-dom'
import { CAPABILITY_LABEL, ROLE_LABEL } from '../auth/permissions'
import type { Capability } from '../auth/permissions'
import { useAuth } from '../auth/useAuth'

export function ForbiddenPage({ capability }: { capability: Capability }) {
  const { user } = useAuth()
  const role = user ? ROLE_LABEL[user.role] : 'Your role'
  return (
    <Paper variant="outlined" sx={{ p: 4, maxWidth: 560 }}>
      <Typography variant="h1" gutterBottom>
        Not available for your role
      </Typography>
      <Typography sx={{ mb: 3 }}>
        Your role (<strong>{role}</strong>) can't open {CAPABILITY_LABEL[capability]}. If you need access, ask an admin.
      </Typography>
      <Button variant="contained" component={RouterLink} to="/map">
        Back to the map
      </Button>
    </Paper>
  )
}
