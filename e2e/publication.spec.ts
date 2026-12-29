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
  'Loopback demo only',
)
test('draft → official link → publish → withdraw', async ({ page, request }) => {
  test.setTimeout(180000)
  const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: env.DATABASE_URL, max: 1 }) })
  const slug = 'test-' + randomUUID().slice(0, 8),
    pkg = 'org.example.test' + slug.slice(5)
  const target = 'https://play.google.com/store/apps/details?id=' + pkg
  const post = { headers: { origin: env.SITE_URL }, maxRedirects: 0 }
  const click = (name: string) => page.getByRole('button', { name, exact: true }).click()
  const fill = (field: string, v: string) => page.locator('form [name="' + field + '"]').fill(v)
  const expand = (text: string) => page.locator('summary').filter({ hasText: text }).click()
  try {
    await page.goto('/admin')
    await fill('email', env.ADMIN_EMAIL)
    await fill('password', env.ADMIN_PASSWORD)
    await click('Sign in')
    await expand('Create a listing')
    await fill('slug', slug)
    await fill('packageId', pkg)
    await fill('publisher', 'Moss Works')
    await fill('category', 'Tools')
    await fill('name', 'Local publication test')
    await fill('tagline', 'Test listing for local delivery')
    const article = '## Gameplay\n' + 'adventure '.repeat(1998) + '**Finish**'
    await fill('description', article + ' extra')
    await expect(page.locator('#listing-description')).toHaveJSProperty(
      'validationMessage',
      'Limit your article to 2,000 words.',
    )
    await fill('description', article)
    await expect(page.locator('#article-count')).toHaveText('2,000 / 2,000 words')
    await expand('Preview article')
    await expect(page.locator('.article-preview h3')).toHaveText('Gameplay')
    await click('Create draft')
    await expect(page.locator('main .badge').first()).toHaveText('DRAFT')
    await expand('Add release')
    await fill('version', '1.0')
    await fill('code', '1')
    await fill('notes', 'Initial test release')
    await click('Create release')
    await expand('Add variant')
    await fill('sourceUrl', target)
    await fill('size', '10')
    await click('Create variant')
    await click('Publish file')
    await expect(page.getByRole('button', { name: 'Withdraw file' })).toBeVisible()
    const variant = await db.variant.findFirstOrThrow({ where: { release: { appSlug: slug } } })
    const route = '/api/get/' + variant.id
    expect((await request.post(route, post)).status()).toBe(404)
    await click('Publish listing')
    await expect(page.getByRole('button', { name: 'Withdraw listing' }).first()).toBeVisible()
    await page.goto('/app/' + slug)
    await expect(page.locator('.article-body strong')).toHaveText('Finish')
    expect((await db.listing.findUniqueOrThrow({ where: { slug } })).description).toBe(article)
    await page.goto('/admin?app=' + slug)
    const redirect = await request.post(route, post)
    expect(redirect.status()).toBe(303)
    expect(redirect.headers().location).toBe(target)
    await click('Withdraw file')
    await expect(page.getByRole('button', { name: 'Publish file' })).toBeVisible()
    expect((await request.post(route, post)).status()).toBe(404)
    await page.getByRole('button', { name: 'Withdraw listing' }).first().click()
    await expect(page.getByRole('button', { name: 'Publish listing' })).toBeVisible()
  } finally {
    // Only the unique test fixture on the isolated preview instance is removed.
    await db.$transaction([
      db.variant.deleteMany({ where: { release: { appSlug: slug } } }),
      db.release.deleteMany({ where: { appSlug: slug } }),
      db.listing.deleteMany({ where: { slug, packageId: pkg } }),
    ])
    await db.$disconnect()
  }
})
