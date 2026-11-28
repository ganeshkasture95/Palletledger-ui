/**
 * Layout for logged-in pages: top bar + role-aware navigation.
 * Desktop (md and up): permanent sidebar. Phones: menu button opens a drawer.
 */
import { useState } from 'react'
import type { ReactElement } from 'react'
import {
  AppBar,
  Box,
  Button,
  Chip,
  Drawer,
  IconButton,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Toolbar,
  Typography,
  useMediaQuery,
} from '@mui/material'
import { useTheme } from '@mui/material/styles'
import GridViewOutlined from '@mui/icons-material/GridViewOutlined'
import LocalShippingOutlined from '@mui/icons-material/LocalShippingOutlined'
import InsightsOutlined from '@mui/icons-material/InsightsOutlined'
import PeopleOutlined from '@mui/icons-material/PeopleOutlined'
import LogoutOutlined from '@mui/icons-material/LogoutOutlined'
import MenuIcon from '@mui/icons-material/Menu'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { can, ROLE_LABEL } from '../auth/permissions'
import type { Capability } from '../auth/permissions'
import { useAuth } from '../auth/useAuth'
import { ConnectionBanner } from './ConnectionBanner'

const DRAWER_WIDTH = 220

interface NavItem {
  to: string
  label: string
  capability: Capability
  icon: ReactElement
}

const NAV_ITEMS: NavItem[] = [
  { to: '/map', label: 'Map', capability: 'viewMap', icon: <GridViewOutlined /> },
  { to: '/shuttle', label: 'Shuttle', capability: 'viewShuttle', icon: <LocalShippingOutlined /> },
  { to: '/dashboard', label: 'Dashboard', capability: 'viewDashboard', icon: <InsightsOutlined /> },
  { to: '/users', label: 'Users', capability: 'manageUsers', icon: <PeopleOutlined /> },
]

export function AppShell() {
  const { user, logout } = useAuth()
  const theme = useTheme()
  const isDesktop = useMediaQuery(theme.breakpoints.up('md'))
  const [drawerOpen, setDrawerOpen] = useState(false)
  const location = useLocation()

  const items = NAV_ITEMS.filter((item) => can(user, item.capability))
  const navigation = (
    <Box component="nav" aria-label="Main">
      <List>
        {items.map((item) => (
          <ListItemButton
            key={item.to}
            component={NavLink}
            to={item.to}
            selected={location.pathname.startsWith(item.to)}
            onClick={() => setDrawerOpen(false)}
          >
            <ListItemIcon sx={{ minWidth: 40 }}>{item.icon}</ListItemIcon>
            <ListItemText primary={item.label} />
          </ListItemButton>
        ))}
      </List>
    </Box>
  )

  return (
    <Box sx={{ display: 'flex', minHeight: '100vh', bgcolor: 'background.default' }}>
      <AppBar position="fixed" elevation={0} sx={{ zIndex: (t) => t.zIndex.drawer + 1 }}>
        <Toolbar sx={{ gap: 1 }}>
          {!isDesktop && (
            <IconButton color="inherit" edge="start" aria-label="Open menu" onClick={() => setDrawerOpen(true)}>
              <MenuIcon />
            </IconButton>
          )}
          <Typography variant="h6" component="span" sx={{ fontWeight: 700, flexGrow: 1 }}>
            PalletLedger
          </Typography>
          {user && (
            <Chip
              data-testid="current-user"
              label={isDesktop ? `${user.username} · ${ROLE_LABEL[user.role]}` : ROLE_LABEL[user.role]}
              sx={{ bgcolor: 'rgba(255,255,255,0.15)', color: 'inherit' }}
            />
          )}
          <Button color="inherit" startIcon={<LogoutOutlined />} onClick={() => void logout()}>
            Log out
          </Button>
        </Toolbar>
      </AppBar>

      {isDesktop ? (
        <Drawer
          variant="permanent"
          sx={{ width: DRAWER_WIDTH, flexShrink: 0, '& .MuiDrawer-paper': { width: DRAWER_WIDTH, boxSizing: 'border-box' } }}
        >
          <Toolbar />
          {navigation}
        </Drawer>
      ) : (
        <Drawer open={drawerOpen} onClose={() => setDrawerOpen(false)}>
          <Box sx={{ width: DRAWER_WIDTH }}>
            <Toolbar />
            {navigation}
          </Box>
        </Drawer>
      )}

      <Box component="main" sx={{ flexGrow: 1, minWidth: 0, p: { xs: 2, md: 3 } }}>
        <Toolbar />
        <ConnectionBanner />
        <Outlet />
      </Box>
    </Box>
  )
}
