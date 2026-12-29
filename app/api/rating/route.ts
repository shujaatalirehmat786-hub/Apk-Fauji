import { randomUUID } from 'node:crypto'
import { z } from 'zod'
import { db, base } from '@/lib/db'
import { limit, sameOrigin } from '@/lib/http'

const input = z.object({ slug: z.string().max(90), stars: z.number().int().min(1).max(5) })
export async function POST(req: Request) {
  if (!sameOrigin(req.headers)) return new Response(null, { status: 403 })
  if (!(await limit(req.headers, 'vote', 120))) return new Response(null, { status: 429 })
  const data = input.safeParse(await req.json().catch(() => null))
  if (!data.success) return new Response(null, { status: 400 })
  const { slug, stars } = data.data
  const cookie = req.headers.get('cookie')?.match(/(?:^|;\s*)fauji-voter=([a-f0-9-]{36})(?:;|$)/)?.[1]
  const voter = cookie || randomUUID()
  const result = await db.$transaction(async (tx) => {
    const app = await tx.listing.findFirst({
      where: {
        slug,
        ratingsEnabled: true,
        status: 'PUBLISHED',
        demo: false,
        releases: { some: { status: 'PUBLISHED', variants: { some: { status: 'PUBLISHED' } } } },
      },
      select: { slug: true },
    })
    if (!app) return null
    await tx.rating.upsert({
      where: { appSlug_voter: { appSlug: slug, voter } },
      update: { stars },
      create: { appSlug: slug, voter, stars },
    })
    return tx.rating.aggregate({ where: { appSlug: slug }, _avg: { stars: true }, _count: true })
  })
  if (!result) return new Response(null, { status: 404 })
  const response = Response.json({ average: result._avg.stars, count: result._count })
  response.headers.set(
    'Set-Cookie',
    'fauji-voter=' +
      voter +
      '; HttpOnly; SameSite=Strict; Path=/; Max-Age=31536000' +
      (base.startsWith('https:') ? '; Secure' : ''),
  )
  return response
}
