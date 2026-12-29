import { db, demo } from '@/lib/db'
import { limit, sameOrigin } from '@/lib/http'
import { destination } from '@/lib/policy'
import { signed } from '@/lib/storage'
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!sameOrigin(req.headers))
    return new Response('Return to the file page to continue.', { status: 403 })
  if (!(await limit(req.headers, 'download', 60)))
    return new Response('Please try again later.', { status: 429 })
  const { id } = await params
  const v = await db.variant.findUnique({
    where: { id },
    include: { release: { include: { app: { include: { publisher: true } } } } },
  })
  const dest = destination(v, demo)
  if (!dest) return new Response('This file is unavailable or was withdrawn.', { status: 404 })
  const url = dest.external || (dest.key && (await signed(dest.key)))
  if (!url) return new Response('File unavailable.', { status: 410 })
  if (v?.release.app.trackClicks) {
    // Clicks must not change the listing revision while an editor is working.
    const slug = v.release.appSlug
    const count = dest.external
      ? db.$executeRaw`UPDATE "Listing" SET "linkClicks" = "linkClicks" + 1 WHERE "slug" = ${slug} AND "trackClicks"`
      : db.$executeRaw`UPDATE "Listing" SET "apkRequests" = "apkRequests" + 1 WHERE "slug" = ${slug} AND "trackClicks"`
    await count.catch(() => console.error('Could not record download click.'))
  }
  return new Response(null, {
    status: 303,
    headers: { location: url, 'Cache-Control': 'private, no-store', 'Referrer-Policy': 'no-referrer' },
  })
}
