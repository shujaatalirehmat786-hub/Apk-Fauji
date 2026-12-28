import { test, expect, type Page } from '@playwright/test'
async function capture(page: Page, name: string) {
  await page.evaluate(() =>
    Promise.all(
      [...document.images].filter((img) => img.complete).map((img) => img.decode().catch(() => {})),
    ),
  )
  await page.screenshot({ path: 'screenshots/' + name + '.png', caret: 'initial' })
}
test('Trail Notes visitor journey', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text().slice(-550))
  })
  await page.goto('/search?q=trail')
  await expect(page.getByRole('heading', { name: /Results for/ })).toBeVisible()
  await capture(page, 'search')
  await page.locator('main .rowlink').first().click()
  await expect(page.getByRole('heading', { name: 'Trail Notes', exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Saved', exact: true })).toBeVisible()
  await page.reload()
  await expect(page.getByRole('button', { name: 'Saved', exact: true })).toBeVisible()
  await page.getByLabel('Android version').selectOption('30')
  await page.getByRole('checkbox', { name: 'arm64-v8a' }).check()
  await expect(page.getByText(/Needs Android 13/)).toBeVisible()
  await page.evaluate(() => window.scrollTo(0, 0))
  await capture(page, 'detail')
  await page.getByRole('link', { name: 'Choose version' }).click()
  await expect(page.getByRole('heading', { name: 'Files for v3.0' })).toBeVisible()
  await expect(page.getByText(/Recommended ·/)).toHaveCount(0)
  await page.locator('.options button').filter({ hasText: 'v2.0' }).click()
  await expect(page.locator('.file-row').filter({ hasText: 'Recommended' })).toContainText('24 MB')
  await expect(page.locator('.file-row').last()).toContainText('39 MB')
  await capture(page, 'versions')
  await page.locator('.file-row').first().getByRole('link').click()
  await expect(page.getByText('Download unavailable')).toBeVisible()
  await expect(page.locator('main form[action*="/api/get"]')).toHaveCount(0)
  await capture(page, 'download')
  await page.getByText('Browse other versions', { exact: false }).click()
  await page.getByRole('button', { name: 'Compare', exact: true }).click()
  await page.waitForURL(/from=trail-notes-2.*to=trail-notes-3/)
  await expect(page.getByText(/\+8 MB/)).toBeVisible()
  await page.goto('/saved')
  await expect(page.locator('main')).toContainText('Trail Notes')
  expect(errors).toEqual([])
})
test('navigation, typeahead, data saver and filters', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Next feature' }).click()
  await expect(page.getByRole('heading', { name: 'Etherbound' })).toBeVisible()
  const games = page.locator('.wide button').first()
  await games.click()
  await expect(page.getByText('All Games', { exact: true })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(games).toBeFocused()
  await page.getByRole('button', { name: 'Data saver' }).click()
  await page.reload()
  await expect(page.locator('.feature img')).toHaveCount(0)
  await page.getByText('Load artwork').click()
  await expect(page.locator('.feature img')).toBeVisible()
  const input = page.getByRole('combobox', { name: 'Search apps and games' })
  await input.fill('trail notse')
  await expect(page.getByRole('option').first()).toContainText('Trail Notes')
  await input.press('ArrowDown')
  await input.press('Enter')
  await page.waitForURL('**/app/trail-notes')
  await expect(page.locator('.screens img')).toHaveCount(0)
  await page.goto('/search?q=trail')
  await page.locator('.filters select[name=size]').selectOption('25')
  await page.locator('.filters button').click()
  await expect(page.getByText('No matches')).toBeVisible()
  await page.goBack()
  await expect(page.locator('main .rowlink')).toHaveCount(1)
  await page.goto('/app/trail-notes/download/wrong-id')
  await expect(page.getByText('Page unavailable')).toBeVisible()
})
test('reflow, mobile filters, media fallback', async ({ page }) => {
  for (const width of [390, 320, 768]) {
    await page.setViewportSize({ width, height: 844 })
    for (const [name, url] of Object.entries({
      search: '/search?q=trail',
      detail: '/app/trail-notes',
      versions: '/app/trail-notes/versions',
      download: '/app/trail-notes/download/trail-notes-2-arm64-v8a',
    })) {
      await page.goto(url)
      await expect(page.locator('main h1')).toBeVisible()
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
        url + ' @ ' + width,
      ).toBeLessThanOrEqual(width)
      if (width === 390) await capture(page, name + '-mobile')
    }
  }
  await page.goto('/search')
  await page.getByRole('button', { name: 'Filter and sort' }).click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toBeHidden()
  await page.route('**/icons/12.svg', (r) => r.abort())
  await page.goto('/app/trail-notes')
  await expect(page.locator('.identity .fallback')).toBeVisible()
  await page.setViewportSize({ width: 720, height: 450 })
  await page.goto('/search?q=' + 'verylongname'.repeat(8))
  await page.locator('html').evaluate((el) => (el.style.fontSize = '200%'))
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(720)
})
