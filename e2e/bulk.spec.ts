import { test, expect } from '@playwright/test'
import { parse } from 'dotenv'
import { readFileSync } from 'node:fs'
import { randomUUID } from 'node:crypto'
import { PrismaClient } from '@prisma/client'
import { PrismaPg } from '@prisma/adapter-pg'
import { template } from '../lib/import-sheet'
const env = parse(readFileSync('.env'))
test.skip(
  env.DEMO_MODE !== 'true' ||
    env.DATABASE_URL !== 'postgresql://postgres:postgres@127.0.0.1:5482/postgres' ||
    env.SITE_URL !== 'http://127.0.0.1:3100' ||
    !!process.env.TEST_URL,
  'Local demo only',
)
test('Bulk import, draft review, search metadata and publication', async ({ page, request }) => {
  test.setTimeout(180000)
  const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: env.DATABASE_URL, max: 1 }) })
  const tag = randomUUID().slice(0, 8)
  const slugs = ['orbit-' + tag, 'lunar-' + tag]
  const records = slugs.map((slug, i) => {
    const id = 'org.test.bulk' + tag + i
    return [
      'Orbit ' + i,
      id,
      'Moss Works',
      'Tools',
      'Solve an orbital puzzle',
      '"Move the moon, then align the planets in a puzzle."',
      '1.0',
      1,
      'Test release',
      12,
      24,
      'https://play.google.com/store/apps/details?id=' + id,
      slug,
      'Games',
      'Orbit ' + i + ' puzzle',
      'Explore the moon',
    ].join(',')
  })
  const click = (name: string) => page.getByRole('button', { name, exact: true }).click()
  const choose = (data: string[]) =>
    page
      .getByLabel('Choose spreadsheet')
      .setInputFiles({
        name: 'sample.csv',
        mimeType: 'text/csv',
        buffer: Buffer.from(template + data.join('\r\n')),
      })
  try {
    expect((await request.post('/api/import', { headers: { origin: env.SITE_URL } })).status()).toBe(403)
    await page.goto('/admin')
    await page.locator('[name=email]').fill(env.ADMIN_EMAIL)
    await page.locator('[name=password]').fill(env.ADMIN_PASSWORD)
    await click('Sign in')
    await page.getByText('Bulk import games and apps', { exact: true }).click()
    await expect(page.getByLabel('Choose spreadsheet')).toBeEnabled()
    await choose([records[0], records[0]])
    await expect(page.getByText('2 need corrections')).toBeVisible({ timeout: 30000 })
    await choose(records)
    await expect(page.getByText('Ready for drafts')).toBeVisible()
    await page.locator('.import-row summary').first().click()
    await expect(page.locator('.search-sample:visible').first()).toContainText('Orbit 0 puzzle')
    await page.locator('.imports').screenshot({ path: '.local/bulk-preview.png' })
    await page.setViewportSize({ width: 375, height: 830 })
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375)
    await click('Create 2 drafts')
    await expect(page.getByText('2 drafts saved')).toBeVisible()
    expect(await db.listing.count({ where: { slug: { in: slugs }, status: 'DRAFT' } })).toBe(2)
    await page.getByRole('link', { name: 'Orbit 0', exact: true }).click()
    await page.getByText('Edit listing', { exact: true }).click()
    await expect(page.locator('[name=seoTitle]')).toHaveValue('Orbit 0 puzzle')
    await page.locator('[name=seoTitle]').fill('Orbit 0 for mobile')
    await expect(page.locator('.search-sample')).toContainText('Orbit 0 for mobile')
    await click('Save listing')
    await page.waitForURL('**/admin?app=' + slugs[0] + '&saved=1')
    await click('Publish file')
    await expect(page.getByRole('button', { name: 'Withdraw file' })).toBeVisible()
    await click('Publish listing')
    await expect(page.getByRole('button', { name: 'Withdraw listing' }).first()).toBeVisible()
    await page.goto('/app/' + slugs[0])
    await expect(page).toHaveTitle('Orbit 0 for mobile | APK Fauji')
    await expect(page.locator('meta[name=description]')).toHaveAttribute('content', 'Explore the moon')
    const schema = await page.locator('script[type="application/ld+json"]').first().textContent()
    expect(JSON.parse(schema!)['@graph'][0].applicationCategory).toBe('GameApplication')
    await page.goto('/admin?app=' + slugs[0])
    await page.getByRole('button', { name: 'Withdraw listing' }).first().click()
    await expect(page.getByRole('button', { name: 'Publish listing' })).toBeVisible()
  } finally {
    await db.$transaction([
      db.variant.deleteMany({ where: { release: { appSlug: { in: slugs } } } }),
      db.release.deleteMany({ where: { appSlug: { in: slugs } } }),
      db.listing.deleteMany({
        where: { slug: { in: slugs }, packageId: { startsWith: 'org.test.bulk' + tag } },
      }),
    ])
    await db.$disconnect()
  }
})
