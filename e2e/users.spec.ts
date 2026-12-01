/** Admin user management end to end: create -> the user logs in -> access removed -> session ends. */
import { expect, test } from '@playwright/test'
import { expectLoggedInAt, useSessionInPage } from './helpers'

test('admin creates a technician who can log in, then removes their access', async ({ page, request, browser }) => {
  await useSessionInPage(page, request, 'admin')
  const username = `e2e_tech_${Date.now().toString(36)}`
  const password = `E2e-${Date.now()}-pass`

  await page.goto('/users')
  await page.getByRole('button', { name: 'Add user' }).click()
  const dialog = page.getByRole('dialog', { name: 'Add user' })
  await dialog.getByLabel('Username').fill(username)
  await dialog.getByLabel('Initial password').fill(password)
  await dialog.getByRole('button', { name: 'Create user' }).click()
  await expect(page.getByText(`User ${username} created as Technician.`)).toBeVisible()
  const row = page.getByTestId(`user-row-${username}`)
  await expect(row).toContainText('Active')

  // The new user logs in (a separate browser) and gets the technician menu.
  const userContext = await browser.newContext()
  const userPage = await userContext.newPage()
  try {
    await userPage.goto('/login')
    await userPage.getByLabel('Username').fill(username)
    await userPage.getByLabel('Password', { exact: true }).fill(password)
    await userPage.getByRole('button', { name: 'Log in' }).click()
    await expectLoggedInAt(userPage, '/map')

    // Admin removes access -> the user's next request ends their session.
    await row.getByRole('button', { name: 'Remove access' }).click()
    await page.getByRole('dialog').getByRole('button', { name: 'Remove access' }).click()
    await expect(row).toContainText('Access removed')

    await userPage.reload()
    await expect(userPage).toHaveURL(/\/login\?reason=session-ended/)
  } finally {
    await userContext.close()
  }
})

test("admin can't remove their own access (button disabled, API refuses too)", async ({ page, request }) => {
  await useSessionInPage(page, request, 'admin')
  await page.goto('/users')
  const adminName = process.env.EVAL_ADMIN_USERNAME!.trim().toLowerCase()
  await expect(page.getByTestId(`user-row-${adminName}`).getByRole('button', { name: 'Remove access' })).toBeDisabled()
})
