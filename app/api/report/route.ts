import { db, demo } from '@/lib/db'
import { limit, sameOrigin } from '@/lib/http'
import { z } from 'zod'
const form = z.object({
  slug: z.string().max(100),
  reason: z.enum([
    'Broken link',
    'Incorrect information',
    'Security concern',
    'Rights or takedown request',
  ]),
  details: z.string().trim().min(10).max(2000),
  email: z.union([z.literal(''), z.email().max(200)]),
})
export async function POST(req: Request) {
  if (!sameOrigin(req.headers)) return new Response(null, { status: 403 })
  if (Number(req.headers.get('content-length') || Infinity) > 16000)
    return new Response(null, { status: 413 })
  if (!(await limit(req.headers, 'report', 6, 300))) return new Response(null, { status: 429 })
  const fields = await req.formData().catch(() => null)
  const data = form.safeParse(fields && Object.fromEntries(fields))
  if (!data.success) return new Response(null, { status: 400 })
  const a = await db.listing.findFirst({
    where: { slug: data.data.slug, status: 'PUBLISHED', ...(demo ? {} : { demo: false }) },
  })
  if (!a) return new Response(null, { status: 404 })
  const { slug, ...rest } = data.data
  await db.report.create({ data: { ...rest, appSlug: slug } })
  return Response.json({ received: true }, { status: 201 })
}
