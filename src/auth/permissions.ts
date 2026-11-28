/**
 * What each role may see or do, in ONE place, mirroring the API's permission classes.
 * This only decides what the UI shows. The server re-checks every request (401/403).
 */
import type { Role, User } from '../api/types'

export type Capability = 'viewMap' | 'viewShuttle' | 'operateStock' | 'viewDashboard' | 'manageUsers'

const ALLOWED_ROLES: Record<Capability, readonly Role[]> = {
  viewMap: ['ADMIN', 'AUDITOR', 'TECHNICIAN'],
  viewShuttle: ['ADMIN', 'AUDITOR', 'TECHNICIAN'],
  operateStock: ['ADMIN', 'TECHNICIAN'], // IsAdminOrTechnician
  viewDashboard: ['ADMIN', 'AUDITOR'], // IsAdminOrAuditor
  manageUsers: ['ADMIN'], // IsAdmin
}

export const ROLE_LABEL: Record<Role, string> = {
  ADMIN: 'Admin',
  AUDITOR: 'Auditor',
  TECHNICIAN: 'Technician',
}

export const CAPABILITY_LABEL: Record<Capability, string> = {
  viewMap: 'the warehouse map',
  viewShuttle: 'the shuttle status',
  operateStock: 'load or unload pallets',
  viewDashboard: 'the auditor dashboard',
  manageUsers: 'user management',
}

export function can(user: User | null, capability: Capability): boolean {
  return user !== null && ALLOWED_ROLES[capability].includes(user.role)
}
