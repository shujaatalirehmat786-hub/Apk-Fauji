import { test, expect } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { parse } from 'dotenv'
import { randomUUID } from 'node:crypto'
import { PrismaClient } from '@prisma/client'
import { PrismaPg } from '@prisma/adapter-pg'
const env = parse(readFileSync('.env'))
test.skip(
  env.DEMO_MODE !== 'true' ||
    env.DATABASE_URL !== 'postgresql://postgres:postgres@127.0.0.1:5482/postgres' ||
    env.SITE_URL !== 'http://127.0.0.1:3100',
  'Local demo only',
)

test('logo, banner and screenshots persist, reorder, display and remove', async ({ page, request }) => {
  test.setTimeout(180000)
  const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: env.DATABASE_URL, max: 1 }) })
  const slug = 'images-' + randomUUID().slice(0, 8)
  const pkg = 'org.example.test' + slug.slice(7)
  const fill = (field: string, value: string) => page.locator('form [name="' + field + '"]').fill(value)
  const click = (name: string) => page.getByRole('button', { name, exact: true }).click()
  const select = (name: string) => page.locator('input[type=file][aria-label="' + name + '"]')
  const visit = async () => {
    await page.goto('/admin?app=' + slug)
    await page.getByText('Edit listing', { exact: true }).click()
  }
  const faults: string[] = []
  page.on('pageerror', (e) => faults.push(e.message))
  page.on('response', async (res) => {
    if (res.url().endsWith('/api/listings') && res.status() >= 400)
      console.log('Save response', res.status(), (await res.text()).slice(0, 220))
  })
  try {
    expect((await request.post('/api/listings', { headers: { origin: env.SITE_URL } })).status()).toBe(
      403,
    )
    await page.goto('/admin')
    await fill('email', env.ADMIN_EMAIL)
    await fill('password', env.ADMIN_PASSWORD)
    await click('Sign in')
    await page.getByText('Create a listing', { exact: true }).click()
    await expect(page.locator('.listing-media')).toBeVisible()
    await page
      .locator('.listing-media')
      .screenshot({ path: 'screenshots/listing-upload.png', caret: 'initial' })
    await fill('slug', slug)
    await fill('packageId', pkg)
    await fill('publisher', 'Moss Works')
    await fill('category', 'Tools')
    await fill('name', 'Studio Journal')
    await fill('tagline', 'Track your next walk')
    await fill('description', 'Temporary local image preview test.')
    await select('Upload logo').setInputFiles('public/icons/0.webp')
    await select('Upload banner').setInputFiles('public/art/apex.webp')
    await select('Upload screenshots').setInputFiles(
      [0, 1, 2].map((n) => 'public/screens/trail-notes-' + n + '.webp'),
    )
    await expect(page.locator('.shot-editor')).toHaveCount(3)
    for (const [i, s] of ['Dashboard', 'Home', 'Customer support'].entries())
      await page.getByLabel('Caption for screenshot ' + (i + 1)).fill(s)
    await click('Move screenshot 2 earlier')
    await expect(page.getByLabel('Caption for screenshot 1')).toHaveValue('Home')
    await page
      .locator('.listing-media')
      .screenshot({ path: 'screenshots/listing-images.png', caret: 'initial' })
    await page.setViewportSize({ width: 390, height: 844 })
    await page
      .locator('.listing-media')
      .screenshot({ path: 'screenshots/listing-images-mobile.png', caret: 'initial' })
    for (const width of [390, 320]) {
      await page.setViewportSize({ width, height: 844 })
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
    }
    await page.setViewportSize({ width: 1280, height: 850 })
    await click('Create draft')
    await expect(page.getByText('Listing preview', { exact: true })).toBeVisible({ timeout: 30000 })
    const get = () => db.listing.findUniqueOrThrow({ where: { slug } })
    const a = await get()
    expect(a.icon).toMatch(/^\/api\/images\//)
    expect(a.screenLabels).toEqual(['Home', 'Dashboard', 'Customer support'])
    expect(await db.listingImage.count({ where: { appSlug: slug } })).toBe(5)
    expect((await request.get(a.icon)).status()).toBe(404)
    const preview = await page.request.get(a.screens[0])
    expect(preview.status()).toBe(200)
    expect(preview.headers()['content-type']).toBe('image/webp')
    await visit()
    await expect(page.locator('.shot-editor')).toHaveCount(3)
    await click('Remove screenshot 2')
    await select('Replace logo').setInputFiles('public/icons/2.webp')
    await click('Remove banner')
    await click('Save listing')
    await page.waitForURL('**/admin?app=' + slug + '&saved=1')
    const b = await get()
    expect(b.screens).toEqual([a.screens[0], a.screens[2]])
    expect(b.screenLabels).toEqual(['Home', 'Customer support'])
    expect(b.art).toBeNull()
    expect(b.icon).not.toBe(a.icon)
    expect(await db.listingImage.count({ where: { appSlug: slug } })).toBe(3)
    expect((await page.request.get(a.icon)).status()).toBe(404)
    await page.getByText('Add release', { exact: true }).click()
    await fill('version', '1.0')
    await fill('code', '1')
    await fill('notes', 'Image check')
    await click('Create release')
    await page.getByText('Add variant', { exact: true }).click()
    await fill('sourceUrl', 'https://play.google.com/store/apps/details?id=' + pkg)
    await fill('size', '10')
    await click('Create variant')
    await click('Publish file')
    await expect(page.getByRole('button', { name: 'Withdraw file' })).toBeVisible()
    await click('Publish listing')
    await expect(page.getByRole('button', { name: 'Withdraw listing' }).first()).toBeVisible()
    expect((await request.get(b.icon)).status()).toBe(200)
    await page.goto('/app/' + slug)
    await expect(page.locator('.screens figcaption')).toHaveText(['Home', 'Customer support'])
    await page.locator('button.open-shot').first().click()
    await click('Next screenshot')
    await expect(page.getByRole('dialog')).toContainText('Customer support')
    await page.keyboard.press('Escape')
    await expect(page.getByRole('dialog')).toBeHidden()
    await page.goto('/admin?app=' + slug)
    await page.getByRole('button', { name: 'Withdraw listing' }).first().click()
    await expect(page.getByRole('button', { name: 'Publish listing' })).toBeVisible()
    expect((await request.get(b.icon)).status()).toBe(404)
    expect(faults).toEqual([])
  } finally {
    await db.$transaction([
      db.variant.deleteMany({ where: { release: { appSlug: slug } } }),
      db.release.deleteMany({ where: { appSlug: slug } }),
      db.listing.deleteMany({ where: { slug, packageId: pkg } }),
    ])
    await db.$disconnect()
  }
})
