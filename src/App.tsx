import { Navigate, Route, Routes } from 'react-router-dom'
import { AppShell } from './app/AppShell'
import { RequireAuth, RequireCapability } from './auth/guards'
import { LoginPage } from './pages/LoginPage'
import { NotFoundPage } from './pages/NotFoundPage'
import { DashboardPage } from './features/dashboard/DashboardPage'
import { MapPage } from './features/map/MapPage'
import { ShuttlePage } from './features/shuttle/ShuttlePage'
import { UsersPage } from './features/users/UsersPage'

/**
 * Routes. Guards mirror the API's permissions (the API still checks every request):
 *   /map, /shuttle  -> any logged-in user
 *   /dashboard      -> admin, auditor      (others see a 403 page)
 *   /users          -> admin               (others see a 403 page)
 */
export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route element={<RequireAuth />}>
        <Route element={<AppShell />}>
          <Route index element={<Navigate to="/map" replace />} />
          <Route path="/map" element={<MapPage />} />
          <Route path="/shuttle" element={<ShuttlePage />} />
          <Route element={<RequireCapability capability="viewDashboard" />}>
            <Route path="/dashboard" element={<DashboardPage />} />
          </Route>
          <Route element={<RequireCapability capability="manageUsers" />}>
            <Route path="/users" element={<UsersPage />} />
          </Route>
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Route>
    </Routes>
  )
}
