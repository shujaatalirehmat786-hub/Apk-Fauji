import { unstable_cache } from 'next/cache'
import { db, demo } from './db'
const live = { status: 'PUBLISHED' as const }
const load = async () => {
  const data = await db.listing.findMany({
    where: { ...live, ...(demo ? {} : { demo: false }) },
    orderBy: [{ priority: 'asc' }, { name: 'asc' }],
    include: {
      category: true,
      publisher: { select: { name: true, slug: true } },
      collections: { select: { slug: true, title: true, description: true } },
      releases: {
        where: live,
        orderBy: { code: 'desc' },
        include: {
          variants: {
            where: live,
            orderBy: { size: 'asc' },
            select: {
              id: true,
              size: true,
              abi: true,
              minApi: true,
              format: true,
              sourceUrl: true,
              scan: true,
              sha256: true,
              signer: true,
              checkedAt: true,
            },
          },
        },
      },
    },
  })
  return data
    .map(({ updatedAt, releases, ...app }) => ({
      ...app,
      firstRelease: app.firstRelease?.toISOString() ?? null,
      updatedAt: updatedAt.toISOString(),
      releases: releases
        .filter((r) => r.variants.length)
        .map((r) => ({
          ...r,
          released: r.released.toISOString(),
          updateDate: r.updateDate?.toISOString() ?? (app.demo ? r.released.toISOString() : null),
          variants: r.variants.map((v) => ({ ...v, checkedAt: v.checkedAt?.toISOString() ?? null })),
        })),
    }))
    .filter((a) => a.releases.length)
}
export const catalog = unstable_cache(load, ['catalog-v4', String(demo)], {
  tags: ['catalog'],
  revalidate: 120,
})
export type Item = Awaited<ReturnType<typeof load>>[number]
// Pass only public, visible fields to interactive rows.
export function card(a: Item) {
  const r = a.releases[0]
  return {
    name: a.name,
    icon: a.icon,
    slug: a.slug,
    category: a.category,
    releases: [
      {
        code: r.code,
        version: r.version,
        variants: r.variants.map((v) => ({ id: v.id, size: v.size })),
      },
    ],
  }
}
export type Card = ReturnType<typeof card>
export type Build = Item['releases'][number]
export type FileInfo = Build['variants'][number]
export async function listing(slug: string) {
  return (await catalog()).find((a) => a.slug === slug)
}
export const guides = unstable_cache(
  () => db.article.findMany({ where: { published: true }, orderBy: { slug: 'asc' } }),
  ['articles'],
  { tags: ['catalog'], revalidate: 3600 },
)
