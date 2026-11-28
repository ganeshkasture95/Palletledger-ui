/**
 * Login, role-aware navigation and route guards, against the real UI + API.
 * Credentials come from the EVAL_* environment variables.
 */
import { expect, test } from '@playwright/test'
import { credentials, expectLoggedInAt, loginViaUi, navLabels, revokeToken, storedToken } from './helpers'

test.describe('login', () => {
  test('wrong password shows a clear error and stays on the login page', async ({ page }) => {
    await page.goto('/login')
    await page.getByLabel('Username').fill(credentials('technician').username)
    await page.getByLabel('Password', { exact: true }).fill('definitely-not-the-password')
    await page.getByRole('button', { name: 'Log in' }).click()
    await expect(page.getByRole('alert')).toHaveText('Invalid username or password.')
    await expect(page).toHaveURL(/\/login/)
  })

  test('empty fields are validated before calling the API', async ({ page }) => {
    await page.goto('/login')
    await page.getByRole('button', { name: 'Log in' }).click()
    await expect(page.getByText('Enter your username.')).toBeVisible()
    await expect(page.getByText('Enter your password.')).toBeVisible()
  })
})

test.describe('each role sees only what it may open', () => {
  const expected = {
    admin: ['Map', 'Shuttle', 'Dashboard', 'Users'],
    auditor: ['Map', 'Shuttle', 'Dashboard'],
    technician: ['Map', 'Shuttle'],
  } as const

  for (const role of ['admin', 'auditor', 'technician'] as const) {
    test(`${role}: lands on the map with the right menu`, async ({ page }) => {
      await loginViaUi(page, role)
      await expectLoggedInAt(page, '/map')
      await expect(page.getByRole('heading', { name: 'Warehouse map' })).toBeVisible()
      expect(await navLabels(page)).toEqual(expected[role])
    })
  }
})

test.describe('route guards', () => {
  test('technician opening /dashboard gets a 403 page naming the role', async ({ page }) => {
    await loginViaUi(page, 'technician')
    await expectLoggedInAt(page, '/map')
    await page.goto('/dashboard')
    await expect(page.getByRole('heading', { name: 'Not available for your role' })).toBeVisible()
    await expect(page.getByText(/Your role \(Technician\) can't open the auditor dashboard/)).toBeVisible()
  })

  test('auditor opening /users gets a 403 page', async ({ page }) => {
    await loginViaUi(page, 'auditor')
    await expectLoggedInAt(page, '/map')
    await page.goto('/users')
    await expect(page.getByText(/Your role \(Auditor\) can't open user management/)).toBeVisible()
  })

  test('logged-out visitor is sent to login and returned to the page they wanted', async ({ page }) => {
    await page.goto('/dashboard')
    await expect(page).toHaveURL(/\/login\?next=%2Fdashboard/)
    const { username, password } = credentials('admin')
    await page.getByLabel('Username').fill(username)
    await page.getByLabel('Password', { exact: true }).fill(password)
    await page.getByRole('button', { name: 'Log in' }).click()
    await expectLoggedInAt(page, '/dashboard')
    await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible()
  })

  test('unknown pages show a 404 page', async ({ page }) => {
    await loginViaUi(page, 'auditor')
    await expectLoggedInAt(page, '/map')
    await page.goto('/no-such-page')
    await expect(page.getByRole('heading', { name: 'Page not found' })).toBeVisible()
  })
})

test.describe('session', () => {
  test('reloading keeps you logged in', async ({ page }) => {
    await loginViaUi(page, 'auditor')
    await expectLoggedInAt(page, '/map')
    await page.reload()
    await expectLoggedInAt(page, '/map')
    await expect(page.getByTestId('current-user')).toContainText('Auditor')
  })

  test('log out returns to login and protected pages are no longer reachable', async ({ page }) => {
    await loginViaUi(page, 'technician')
    await expectLoggedInAt(page, '/map')
    await page.getByRole('button', { name: 'Log out' }).click()
    await expect(page).toHaveURL(/\/login\?reason=logged-out/)
    await expect(page.getByText('You have been logged out.')).toBeVisible()
    // Redirects use history "replace", so Back can't bring a protected page back.
    await page.goBack()
    await expect(page.getByRole('heading', { name: 'Warehouse map' })).toBeHidden()
    // Opening a protected page directly now asks for a login.
    await page.goto('/map')
    await expect(page).toHaveURL(/\/login\?next=%2Fmap/)
  })

  test('a session ended elsewhere sends you back to login with a message', async ({ page, request }) => {
    await loginViaUi(page, 'technician')
    await expectLoggedInAt(page, '/map')
    // Same token revoked "from another device" (as deactivation or a password reset would).
    await revokeToken(request, await storedToken(page))
    await page.reload() // the app re-checks the session with the server
    await expect(page).toHaveURL(/\/login\?reason=session-ended/)
    await expect(page.getByText('Your session has ended. Please log in again.')).toBeVisible()
  })
})

test.describe('phone layout', () => {
  test.use({ viewport: { width: 412, height: 915 }, isMobile: true, hasTouch: true })

  test('menu button opens the navigation and nothing overflows sideways', async ({ page }) => {
    await loginViaUi(page, 'admin')
    await expectLoggedInAt(page, '/map')
    await expect(page.getByRole('navigation', { name: 'Main' })).toBeHidden()
    await page.getByRole('button', { name: 'Open menu' }).click()
    await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Shuttle' }).click()
    await expect(page).toHaveURL(/\/shuttle$/)
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
    expect(overflow).toBeLessThanOrEqual(0)
  })
})
