import {test,expect} from '@playwright/test'

test('catalog routes, publisher, pagination and indexing rules', async ({request})=>{
 test.setTimeout(180000)
 for(const url of ['/apps','/games','/category/productivity','/developer/moss-works','/collections','/collections/outdoors','/charts?type=Apps','/guides','/guides/choose-an-apk','/about','/search?page=2','/app/etherbound/download/etherbound-2-universal']){
  const response=await request.get(url)
  expect(response.status(),url).toEqual(200)
  const html=(await response.text()).replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'')
  expect(html).toContain('noindex')
  expect(html).toContain('<h1')
  expect(html).not.toContain('Page unavailable')
  expect(html).not.toContain('Couldn’t load this page')
  expect((await response.text())).not.toContain('SoftwareApplication')
  if(url.startsWith('/search'))expect(html).toContain('Previous')
  if(url.includes('/download/'))expect(html).toContain('XAPK')
 }
 expect(await (await request.get('/robots.txt')).text()).toContain('Disallow: /')
 expect(await (await request.get('/sitemap.xml')).text()).not.toContain('<loc>')
})

test('saved update and theme survive navigation',async({page})=>{
 await page.goto('/saved')
 await page.evaluate(()=>localStorage.setItem('fauji.saved',JSON.stringify({'trail-notes':2})))
 await page.reload()
 await expect(page.getByText(/Update available/)).toBeVisible()
 await page.locator('.saved-row a.rowlink').click()
 await expect(page.getByRole('button',{name:'Saved',exact:true})).toBeVisible()
 await page.getByRole('button',{name:'Toggle theme'}).click()
 await page.goto('/saved')
 await expect(page.locator('html')).toHaveAttribute('data-theme','dark')
 await expect(page.locator('.saved-row')).toBeVisible()
 await expect(page.getByText(/Update available/)).toHaveCount(0)
})
