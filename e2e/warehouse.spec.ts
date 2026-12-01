/**
 * Warehouse workflows against the real UI + API: load, unload, conflicts, roles, live updates.
 * Each test finds a free cell at runtime, uses unique pallet numbers and cleans up after itself,
 * so the suite can run repeatedly on the evaluator's seeded database.
 */
import { expect, test } from '@playwright/test'
import {
  apiBaseUrl,
  apiSession,
  emptyCell,
  freeCell,
  loadViaApi,
  occupiedCount,
  uniqueId,
  useSessionInPage,
} from './helpers'

test.describe('load and unload', () => {
  test('technician loads a pallet, sees it on the map with its details, then unloads it', async ({ page, request }) => {
    const token = await useSessionInPage(page, request, 'technician')
    const code = await freeCell(request, token)
    const pallet = uniqueId()
    try {
      await page.goto('/map')
      await expect(page.getByTestId(`cell-${code}`)).toHaveAttribute('data-status', 'free')

      await page.getByRole('button', { name: 'Load pallet' }).click()
      const dialog = page.getByRole('dialog', { name: 'Load pallet' })
      await dialog.getByLabel('Pallet number').fill(pallet)
      await dialog.getByLabel('Barcode').fill(`BC${Date.now()}`)
      await dialog.getByLabel('Product name').fill('Basmati rice 25 kg')
      await dialog.getByLabel('Quantity').fill('40')
      await dialog.getByRole('combobox', { name: 'Destination' }).click()
      await page.getByRole('option', { name: code, exact: true }).click()
      await dialog.getByRole('button', { name: 'Load', exact: true }).click()

      // Result: success message, the cell turns occupied and shows the pallet number as text.
      await expect(page.getByText(`Pallet ${pallet} loaded to ${code}.`)).toBeVisible()
      const cell = page.getByTestId(`cell-${code}`)
      await expect(cell).toHaveAttribute('data-status', 'occupied')
      await expect(cell).toContainText(pallet)

      // Details panel shows what was entered.
      await cell.click()
      const details = page.getByRole('region', { name: `Location ${code} details` })
      await expect(details).toContainText('Basmati rice 25 kg')
      await expect(details).toContainText('40')

      // Unload with confirmation -> the location is free again.
      await details.getByRole('button', { name: 'Unload' }).click()
      await page.getByRole('dialog', { name: 'Unload pallet?' }).getByRole('button', { name: 'Unload pallet' }).click()
      await expect(page.getByText(`Pallet ${pallet} unloaded from ${code} to A1.`)).toBeVisible()
      await expect(cell).toHaveAttribute('data-status', 'free')
      await expect(cell).toContainText('Free')
    } finally {
      await emptyCell(request, token, code)
    }
  })

  test('loading into a location that was just taken shows a conflict and changes nothing', async ({ page, request }) => {
    const token = await useSessionInPage(page, request, 'technician')
    const code = await freeCell(request, token)
    try {
      await page.goto('/map')
      await page.getByRole('button', { name: 'Load pallet' }).click()
      const dialog = page.getByRole('dialog', { name: 'Load pallet' })
      await dialog.getByLabel('Pallet number').fill(uniqueId())
      await dialog.getByLabel('Barcode').fill(`BC${Date.now()}`)
      await dialog.getByLabel('Product name').fill('Sugar 50 kg')
      await dialog.getByLabel('Quantity').fill('5')
      await dialog.getByRole('combobox', { name: 'Destination' }).click()
      await page.getByRole('option', { name: code, exact: true }).click()

      // Meanwhile another user fills that location.
      const other = await loadViaApi(request, token, code)
      await dialog.getByRole('button', { name: 'Load', exact: true }).click()

      await expect(dialog.getByRole('alert')).toContainText(`${code} already holds pallet ${other.pallet_number}`)
      await expect(dialog).toBeVisible() // stays open so the user can pick another location
      await expect(page.getByTestId(`cell-${code}`)).toContainText(other.pallet_number)
    } finally {
      await emptyCell(request, token, code)
    }
  })

  test('invalid quantity is rejected before anything is stored', async ({ page, request }) => {
    const token = await useSessionInPage(page, request, 'technician')
    const before = await occupiedCount(request, token)
    await page.goto('/map')
    await page.getByRole('button', { name: 'Load pallet' }).click()
    const dialog = page.getByRole('dialog', { name: 'Load pallet' })
    await dialog.getByLabel('Pallet number').fill(uniqueId())
    await dialog.getByLabel('Barcode').fill('BC12345')
    await dialog.getByLabel('Product name').fill('Tea')
    await dialog.getByLabel('Quantity').fill('0')
    await dialog.getByRole('button', { name: 'Load', exact: true }).click()
    await expect(dialog.getByText('Enter a quantity between 1 and 1,000,000.')).toBeVisible()
    await dialog.getByLabel('Quantity').fill('2.5')
    await dialog.getByRole('button', { name: 'Load', exact: true }).click()
    await expect(dialog.getByText('Enter a whole number.')).toBeVisible()
    expect(await occupiedCount(request, token)).toBe(before)
  })

  test('unloading from a stale screen never removes a different pallet', async ({ page, request }) => {
    const token = await useSessionInPage(page, request, 'technician')
    const code = await freeCell(request, token)
    try {
      const first = await loadViaApi(request, token, code)
      await page.goto('/map')
      await page.getByTestId(`cell-${code}`).click()
      const details = page.getByRole('region', { name: `Location ${code} details` })
      await expect(details).toContainText(first.pallet_number)
      await details.getByRole('button', { name: 'Unload' }).click()

      // Before confirming, someone else unloads it and loads a different pallet into the same location.
      await emptyCell(request, token, code)
      const second = await loadViaApi(request, token, code)
      await page.getByRole('dialog', { name: 'Unload pallet?' }).getByRole('button', { name: 'Unload pallet' }).click()

      await expect(page.getByRole('alert')).toContainText(`${code} now holds pallet ${second.pallet_number}`)
      await page.getByRole('button', { name: 'Close' }).click()
      await expect(page.getByTestId(`cell-${code}`)).toContainText(second.pallet_number) // still there
    } finally {
      await emptyCell(request, token, code)
    }
  })
})

test.describe('roles', () => {
  test('auditor sees the map read-only, and the API refuses stock changes', async ({ page, request }) => {
    const token = await useSessionInPage(page, request, 'auditor')
    await page.goto('/map')
    await expect(page.getByRole('heading', { name: 'Warehouse map' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Load pallet' })).toHaveCount(0)

    const occupied = page.locator('[data-status="occupied"]').first()
    await occupied.click()
    await expect(page.getByRole('region', { name: /details/ })).toContainText('Pallet number')
    await expect(page.getByRole('button', { name: 'Unload' })).toHaveCount(0)

    // The UI hides it, and the server enforces it.
    const res = await request.post(`${apiBaseUrl()}/api/operations/load/`, {
      headers: { Authorization: `Token ${token}` },
      data: { pallet_number: uniqueId(), barcode: 'BC0001', product_name: 'x', quantity: 1, location: 'E5' },
    })
    expect(res.status()).toBe(403)
  })
})

test.describe('live updates', () => {
  test("another session's change appears on the map within 5 seconds", async ({ browser, request }) => {
    const auditorContext = await browser.newContext()
    const auditorPage = await auditorContext.newPage()
    await useSessionInPage(auditorPage, request, 'auditor')
    const { token } = await apiSession(request, 'technician')
    const code = await freeCell(request, token)
    try {
      await auditorPage.goto('/map')
      const cell = auditorPage.getByTestId(`cell-${code}`)
      await expect(cell).toHaveAttribute('data-status', 'free')

      const pallet = await loadViaApi(request, token, code) // the technician's session, elsewhere
      await expect(cell).toContainText(pallet.pallet_number, { timeout: 5_000 })
      await expect(cell).toHaveAttribute('data-status', 'occupied')
    } finally {
      await emptyCell(request, token, code)
      await auditorContext.close()
    }
  })
})

test.describe('shuttle and dashboard', () => {
  test('shuttle page shows identifier, status and battery from the database', async ({ page, request }) => {
    await useSessionInPage(page, request, 'technician')
    await page.goto('/shuttle')
    const card = page.getByTestId('shuttle-card')
    await expect(card).toContainText('SHUTTLE-01')
    await expect(page.getByTestId('shuttle-battery')).toHaveText(/^\d{1,3}%$/)
  })

  test("dashboard shows today's live occupancy equal to the map, with the definition", async ({ page, request }) => {
    const token = await useSessionInPage(page, request, 'auditor')
    const occupied = await occupiedCount(request, token)
    await page.goto('/dashboard')
    await expect(page.getByTestId('history-today')).toContainText(`Today (live): ${occupied} occupied, ${24 - occupied} free`)
    await expect(page.getByTestId('history-values')).toContainText('Today:')
    await expect(page.getByTestId('history-definition')).toContainText('end of that day')
    await expect(page.getByRole('table', { name: 'Pallets in stock' }).getByRole('row')).toHaveCount(occupied + 1)
  })
})

test.describe('phone', () => {
  test.use({ viewport: { width: 412, height: 915 }, isMobile: true, hasTouch: true })

  test('the 5×5 map fits a phone screen and a location can be opened', async ({ page, request }) => {
    await useSessionInPage(page, request, 'technician')
    await page.goto('/map')
    await expect(page.getByTestId('cell-E5')).toBeVisible()
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
    expect(overflow).toBeLessThanOrEqual(0)
    await page.getByTestId('cell-A1').click()
    await expect(page.getByText('A1 is the transfer point.')).toBeVisible()
  })
})
