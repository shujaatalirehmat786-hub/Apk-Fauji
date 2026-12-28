import { test, expect } from '@playwright/test'
test('home layouts', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text().slice(-2200))
  })
  const res = await page.goto('/', { waitUntil: 'domcontentloaded' })
  expect(res?.status()).toBe(200)
  await expect(page.getByText('Trending Games')).toBeVisible()
  for (const width of [1440, 768, 390, 320]) {
    await page.setViewportSize({ width, height: width > 800 ? 900 : 844 })
    await page.locator('.feature img').evaluate((image: HTMLImageElement) => image.decode())
    await page.screenshot({ caret: 'initial', path: 'screenshots/home-' + width + '.png' })
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
  }
  await page.getByRole('button', { name: 'Toggle theme' }).click()
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.screenshot({ caret: 'initial', path: 'screenshots/home-dark.png' })
  expect(errors).toEqual([])
})
