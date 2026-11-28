import { expect, test } from '@playwright/test'

// Wiring check: the UI loads and successfully calls the real API's /health/ endpoint.
test('UI loads and reaches the API', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'PalletLedger' })).toBeVisible()
  await expect(page.getByTestId('api-status')).toHaveText('API online', { timeout: 10_000 })
})
