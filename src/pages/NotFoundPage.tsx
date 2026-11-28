import { Button, Paper, Typography } from '@mui/material'
import { Link as RouterLink } from 'react-router-dom'

export function NotFoundPage() {
  return (
    <Paper variant="outlined" sx={{ p: 4, maxWidth: 560 }}>
      <Typography variant="h1" gutterBottom>
        Page not found
      </Typography>
      <Typography sx={{ mb: 3 }}>This page doesn't exist. Check the address, or go back to the map.</Typography>
      <Button variant="contained" component={RouterLink} to="/map">
        Back to the map
      </Button>
    </Paper>
  )
}
