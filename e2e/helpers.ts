import { expect } from '@playwright/test'
import type { APIRequestContext, Page } from '@playwright/test'

export type DemoRole = 'admin' | 'auditor' | 'technician'

/** Demo credentials come ONLY from the environment (EVAL_*), never from the code. */
export function credentials(role: DemoRole): { username: string; password: string } {
  const key = role.toUpperCase()
  const username = process.env[`EVAL_${key}_USERNAME`]
  const password = process.env[`EVAL_${key}_PASSWORD`]
  if (!username || !password) {
    throw new Error(`Set EVAL_${key}_USERNAME and EVAL_${key}_PASSWORD to run the end-to-end tests.`)
  }
  return { username, password }
}

/** Same resolution order as the app's vite.config.ts. */
export function apiBaseUrl(): string {
  return (
    process.env.VITE_API_BASE_URL ||
    process.env.API_BASE_URL ||
    process.env.REACT_APP_API_BASE_URL ||
    'http://127.0.0.1:8000'
  ).replace(/\/+$/, '')
}

export async function loginViaUi(page: Page, role: DemoRole, path = '/login'): Promise<void> {
  const { username, password } = credentials(role)
  await page.goto(path)
  await page.getByLabel('Username').fill(username)
  await page.getByLabel('Password', { exact: true }).fill(password)
  await page.getByRole('button', { name: 'Log in' }).click()
}

export async function expectLoggedInAt(page: Page, path: string): Promise<void> {
  await expect(page).toHaveURL(new RegExp(`${path.replace('/', '\\/')}$`), { timeout: 30_000 })
  await expect(page.getByTestId('current-user')).toBeVisible()
}

/** Labels of the main navigation, in order. */
export async function navLabels(page: Page): Promise<string[]> {
  const links = page.getByRole('navigation', { name: 'Main' }).getByRole('link')
  return (await links.allInnerTexts()).map((t) => t.trim())
}

/** The token the UI stored after logging in (used to act "from another device"). */
export async function storedToken(page: Page): Promise<string> {
  const token = await page.evaluate(() => localStorage.getItem('palletledger.token'))
  if (!token) throw new Error('No token stored after login')
  return token
}

export async function revokeToken(request: APIRequestContext, token: string): Promise<void> {
  const res = await request.post(`${apiBaseUrl()}/api/auth/logout/`, { headers: { Authorization: `Token ${token}` } })
  expect(res.status()).toBe(204)
}

// --- API sessions (keeps UI logins, and the login rate limit, for the login tests only) ---------
interface Session {
  token: string
  user: unknown
}
const sessions = new Map<DemoRole, Session>()

/** A valid token for a demo role: reused across tests, re-issued if a test revoked it. */
export async function apiSession(request: APIRequestContext, role: DemoRole): Promise<Session> {
  const cached = sessions.get(role)
  if (cached) {
    const me = await request.get(`${apiBaseUrl()}/api/auth/me/`, { headers: { Authorization: `Token ${cached.token}` } })
    if (me.ok()) return cached
  }
  const res = await request.post(`${apiBaseUrl()}/api/auth/login/`, { data: credentials(role) })
  expect(res.status(), 'API login for test setup').toBe(200)
  const body = (await res.json()) as Session
  sessions.set(role, body)
  return body
}

/** Open the app already logged in as `role` (token placed where the app keeps it). */
export async function useSessionInPage(page: Page, request: APIRequestContext, role: DemoRole): Promise<string> {
  const { token, user } = await apiSession(request, role)
  await page.addInitScript(
    ([t, u]) => {
      localStorage.setItem('palletledger.token', t)
      localStorage.setItem('palletledger.user', u)
    },
    [token, JSON.stringify(user)] as const,
  )
  return token
}

// --- Warehouse helpers (test data is unique per run and cleaned up) -------------------------
export function uniqueId(prefix = 'E2E'): string {
  return `${prefix}-${Date.now().toString(36).toUpperCase()}${Math.floor(Math.random() * 1296).toString(36).toUpperCase()}`
}

interface ApiCell {
  code: string
  kind: string
  pallet: { id: number; pallet_number: string } | null
}

export async function mapCells(request: APIRequestContext, token: string): Promise<ApiCell[]> {
  const res = await request.get(`${apiBaseUrl()}/api/warehouse/`, { headers: { Authorization: `Token ${token}` } })
  expect(res.ok()).toBeTruthy()
  return ((await res.json()) as { cells: ApiCell[] }).cells
}

export async function occupiedCount(request: APIRequestContext, token: string): Promise<number> {
  return (await mapCells(request, token)).filter((c) => c.pallet).length
}

/** A free storage cell, chosen at runtime (never hard-coded). */
export async function freeCell(request: APIRequestContext, token: string): Promise<string> {
  const free = (await mapCells(request, token)).filter((c) => c.kind === 'STORAGE' && !c.pallet)
  if (free.length === 0) throw new Error('No free storage location for the test')
  return free[free.length - 1].code
}

export async function loadViaApi(
  request: APIRequestContext,
  token: string,
  location: string,
  palletNumber = uniqueId(),
): Promise<{ id: number; pallet_number: string }> {
  const res = await request.post(`${apiBaseUrl()}/api/operations/load/`, {
    headers: { Authorization: `Token ${token}` },
    data: {
      pallet_number: palletNumber,
      barcode: palletNumber.replace(/[^A-Za-z0-9]/g, ''),
      product_name: 'E2E test goods',
      quantity: 7,
      location,
    },
  })
  expect(res.status(), await res.text()).toBe(201)
  return ((await res.json()) as { pallet: { id: number; pallet_number: string } }).pallet
}

/** Cleanup: unload whatever is in `location` now (ignores "already empty"). */
export async function emptyCell(request: APIRequestContext, token: string, location: string): Promise<void> {
  const cell = (await mapCells(request, token)).find((c) => c.code === location)
  if (!cell?.pallet) return
  await request.post(`${apiBaseUrl()}/api/operations/unload/`, {
    headers: { Authorization: `Token ${token}` },
    data: { location, pallet_id: cell.pallet.id },
  })
}
