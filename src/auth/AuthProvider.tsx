/**
 * Login state.
 *
 * - Token kept in localStorage: the UI (vercel.app) and API (onrender.com) are different sites,
 *   and browsers increasingly block third-party cookies. Revocation happens on the server.
 * - The last known user is cached too, so a reload shows the app immediately even while a
 *   free-tier server is still waking up; /me then refreshes it in the background.
 * - ANY 401 from the API = the session ended (logout elsewhere, deactivated, password reset):
 *   clear everything and go to the login page with a message.
 */
import { useCallback, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { api, LOGIN_TIMEOUT_MS, setAuthToken, setUnauthorizedHandler } from '../api/client'
import type { LoginResponse, User } from '../api/types'
import { AuthContext } from './AuthContext'
import type { AuthContextValue, AuthStatus, EndReason } from './AuthContext'

const TOKEN_KEY = 'palletledger.token'
const USER_KEY = 'palletledger.user'

interface Stored {
  token: string | null
  user: User | null
}

function readStored(): Stored {
  try {
    const token = localStorage.getItem(TOKEN_KEY)
    const user = localStorage.getItem(USER_KEY)
    return { token, user: token && user ? (JSON.parse(user) as User) : null }
  } catch {
    return { token: null, user: null } // storage blocked (private mode etc.): just log in again
  }
}

function writeStored(token: string | null, user: User | null): void {
  try {
    if (token && user) {
      localStorage.setItem(TOKEN_KEY, token)
      localStorage.setItem(USER_KEY, JSON.stringify(user))
    } else {
      localStorage.removeItem(TOKEN_KEY)
      localStorage.removeItem(USER_KEY)
    }
  } catch {
    // ignore: the app still works for this tab
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient()
  // Set the API token synchronously so children's first requests are authenticated.
  const [stored] = useState<Stored>(() => {
    const value = readStored()
    setAuthToken(value.token)
    return value
  })
  const [token, setToken] = useState<string | null>(stored.token)
  const [user, setUser] = useState<User | null>(stored.user)
  const [endReason, setEndReason] = useState<EndReason | null>(null)

  // No navigation here: React Router runs navigations as low-priority transitions, so navigating
  // AND clearing the token raced (the guard redirected to ?next=… first). Instead we record WHY the
  // session ended and let RequireAuth do the one redirect, to /login?reason=<why>.
  const endSession = useCallback(
    (reason: EndReason) => {
      setAuthToken(null)
      writeStored(null, null)
      setEndReason(reason)
      setToken(null)
      setUser(null)
      queryClient.clear()
    },
    [queryClient],
  )

  useEffect(() => {
    setUnauthorizedHandler(() => endSession('session-ended'))
    return () => setUnauthorizedHandler(null)
  }, [endSession])

  // Keep the user (especially the role) fresh: refetched when the window regains focus.
  const me = useQuery({
    queryKey: ['me', token],
    queryFn: () => api<User>('GET', '/api/auth/me/'),
    enabled: token !== null,
    staleTime: 30_000,
    refetchOnWindowFocus: true,
  })
  // Freshest known user: the server's answer if we have one, else the cached/logged-in user.
  const currentUser = token === null ? null : (me.data ?? user)
  useEffect(() => {
    if (token && me.data) writeStored(token, me.data) // sync to storage (an external system)
  }, [token, me.data])

  const login = useCallback(
    async (username: string, password: string) => {
      const result = await api<LoginResponse>('POST', '/api/auth/login/', {
        body: { username, password },
        timeoutMs: LOGIN_TIMEOUT_MS,
        skipAuthHandling: true,
      })
      setAuthToken(result.token)
      writeStored(result.token, result.user)
      queryClient.setQueryData(['me', result.token], result.user)
      setEndReason(null)
      setToken(result.token)
      setUser(result.user)
      return result.user
    },
    [queryClient],
  )

  const logout = useCallback(async () => {
    try {
      await api('POST', '/api/auth/logout/', { skipAuthHandling: true, timeoutMs: 5_000 })
    } catch {
      // Even if the server can't be reached, forget the session locally.
    }
    endSession('logged-out')
  }, [endSession])

  const status: AuthStatus = token === null ? 'anonymous' : currentUser === null ? 'loading' : 'authenticated'
  const value = useMemo<AuthContextValue>(
    () => ({ user: currentUser, status, endReason, login, logout }),
    [currentUser, status, endReason, login, logout],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
