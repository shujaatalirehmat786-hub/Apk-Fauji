import { base, demo } from '@/lib/db'
import { catalog, guides } from '@/lib/catalog'
import type { MetadataRoute } from 'next'
export const dynamic = 'force-dynamic'
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  if (demo) return []
  const items = await catalog()
  const paths = new Set(['/', '/apps', '/games', '/charts', '/guides', '/about'])
  for (const a of items) {
    paths.add('/app/' + a.slug)
    paths.add('/app/' + a.slug + '/versions')
    paths.add('/developer/' + a.developer)
    paths.add('/category/' + a.categoryId)
    for (const c of a.collections) {
      paths.add('/collections')
      paths.add('/collections/' + c.slug)
    }
  }
  for (const post of await guides()) paths.add('/guides/' + post.slug)
  return [...paths].map((path) => ({ url: base + path }))
}
