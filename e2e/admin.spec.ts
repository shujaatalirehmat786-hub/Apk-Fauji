import { test, expect } from '@playwright/test'
import { parse } from 'dotenv'
import { readFileSync } from 'node:fs'
const env = parse(readFileSync('.env'))
test.skip(env.DEMO_MODE !== 'true' || env.SITE_URL !== 'http://127.0.0.1:3100', 'Loopback demo only')
test('anonymous requests cannot access the admin catalog or upload', async ({ page, request }) => {
  await page.goto('/admin')
  await expect(page.getByRole('heading', { name: 'Admin sign in' })).toBeVisible()
  await expect(page.locator('main')).not.toContainText('Trail Notes')
  const upload = await request.post('/api/upload/trail-notes-2-arm64-v8a', {
    headers: { origin: env.SITE_URL },
  })
  expect(upload.status()).toBe(403)
  const unavailable = await request.post('/api/get/trail-notes-2-arm64-v8a', {
    headers: { origin: env.SITE_URL },
    maxRedirects: 0,
  })
  expect(unavailable.status()).toBe(404)
  const cross = await request.post('/api/report', { headers: { origin: 'https://other.invalid' } })
  expect(cross.status()).toBe(403)
})
test('report, sign in, resolve and restore a withdrawn demo listing', async ({ page }) => {
  test.setTimeout(150000)
  await page.goto('/app/shadow-path')
  await page.getByText('Report a problem', { exact: true }).click()
  await page.getByLabel('Details', { exact: true }).fill('Local verification of the takedown queue.')
  await page.getByRole('button', { name: 'Send report' }).click()
  await expect(page.getByRole('status')).toHaveText('Report received for review.')
  await page.goto('/admin')
  await page.getByLabel('Email', { exact: true }).fill(env.ADMIN_EMAIL)
  await page.getByLabel('Password', { exact: true }).fill(env.ADMIN_PASSWORD)
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page.getByRole('heading', { name: 'Catalog admin' })).toBeVisible()
  await page.screenshot({ path: 'screenshots/admin.png', caret: 'initial' })
  await page
    .locator('#reports article')
    .filter({ hasText: 'Local verification of the takedown queue.' })
    .first()
    .getByRole('button', { name: 'Mark resolved' })
    .click()
  await expect(page.getByRole('status')).toHaveText('Changes saved')
  await page.goto('/admin?app=shadow-path')
  const withdraw = page.getByRole('button', { name: 'Withdraw listing' }).first()
  if (await withdraw.isVisible()) {
    await withdraw.click()
    await expect(page.getByRole('button', { name: 'Publish listing' })).toBeVisible()
  }
  try {
    const check = await page.request.get('/api/suggest?q=shadow')
    expect(await check.json()).toEqual([])
  } finally {
    await page.getByRole('button', { name: 'Publish listing' }).click()
    await expect(withdraw).toBeVisible()
  }
  const restored = await page.request.get('/api/suggest?q=shadow')
  expect((await restored.json())[0]?.slug).toBe('shadow-path')
  await page.getByRole('button', { name: 'Sign out' }).click()
  await expect(page.getByRole('heading', { name: 'Admin sign in' })).toBeVisible()
})
