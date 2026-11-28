import { createContext } from 'react'
import type { User } from '../api/types'

/** loading = a saved token exists but the user isn't known yet. */
export type AuthStatus = 'loading' | 'authenticated' | 'anonymous'

/** Why the last session ended; the route guard turns it into the login page message. */
export type EndReason = 'session-ended' | 'logged-out'

export interface AuthContextValue {
  user: User | null
  status: AuthStatus
  endReason: EndReason | null
  login: (username: string, password: string) => Promise<User>
  logout: () => Promise<void>
}

export const AuthContext = createContext<AuthContextValue | null>(null)
