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
