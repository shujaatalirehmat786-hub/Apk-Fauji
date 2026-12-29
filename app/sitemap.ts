import { base, demo } from '@/lib/db'
import { catalog, guides } from '@/lib/catalog'
import type { MetadataRoute } from 'next'
export const dynamic = 'force-dynamic'
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  if (demo) return []
  const items = await catalog()
  const paths = new Set(['/', '/about'])
  const modified = new Map<string, Date>()
  if (items.length) paths.add('/charts')
  for (const a of items) {
    paths.add('/' + a.kind.toLowerCase())
    paths.add('/app/' + a.slug)
    modified.set('/app/' + a.slug, new Date(a.updatedAt))
    paths.add('/app/' + a.slug + '/versions')
    paths.add('/developer/' + a.developer)
    paths.add('/category/' + a.categoryId)
    for (const c of a.collections) {
      paths.add('/collections')
      paths.add('/collections/' + c.slug)
    }
  }
  for (const post of await guides()) {
    paths.add('/guides')
    paths.add('/guides/' + post.slug)
    modified.set('/guides/' + post.slug, new Date(post.updatedAt))
  }
  return [...paths].map((path) => ({ url: base + path, lastModified: modified.get(path) }))
}
