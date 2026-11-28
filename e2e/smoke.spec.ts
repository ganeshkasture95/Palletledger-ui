import { expect, test } from '@playwright/test'

// Wiring check: the login page loads and its status chip confirms the real API's /health/ answers.
test('login page loads and reaches the API', async ({ page }) => {
  await page.goto('/login')
  await expect(page.getByRole('heading', { name: 'PalletLedger' })).toBeVisible()
  await expect(page.getByTestId('server-status')).toHaveText('Server online', { timeout: 90_000 })
})
