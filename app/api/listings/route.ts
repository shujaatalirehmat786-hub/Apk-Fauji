import { optionalDetails, initialRelease } from '@/lib/details'
import { revalidateTag } from 'next/cache'
import { article } from '@/lib/article'
import { z } from 'zod'
import { db, demo } from '@/lib/db'
import { limit, sameOrigin } from '@/lib/http'
import { user } from '@/lib/session'
import { ListingError, prepareImages } from '@/lib/listing-images'
import { maxBatchBytes } from '@/lib/image-limits'

const slug = z
  .string()
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
  .max(90)
const toSlug = (s: string) =>
  slug.parse(
    s
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, ''),
  )
const fields = z.object({
  op: z.enum(['create', 'update']),
  slug,
  name: z.string().trim().min(1).max(100),
  tagline: z.string().trim().min(4).max(130),
  description: article,
  seoTitle: z
    .string()
    .trim()
    .max(100)
    .transform((v) => v || null)
    .optional(),
  seoDescription: z
    .string()
    .trim()
    .max(250)
    .transform((v) => v || null)
    .optional(),
  kind: z.enum(['Games', 'Apps']),
})
const details = z.object({
  publisher: z.string().trim().min(1).max(80),
  category: z.string().trim().min(1).max(40),
  packageId: z
    .string()
    .trim()
    .regex(/^[A-Za-z]\w*(\.[A-Za-z]\w*)+$/)
    .max(150),
  host: z.string().trim().toLowerCase().max(255),
})
function issue(error: string, status = 400) {
  return Response.json({ error }, { status })
}
export async function POST(req: Request) {
  const actor = await user()
  if (!actor || !sameOrigin(req.headers)) return issue('Sign in again to save this listing.', 403)
  const size = Number(req.headers.get('content-length'))
  if (!size || size > maxBatchBytes + 128000)
    return issue('Select up to 40 MB of new images per save.', 413)
  if (!req.headers.get('content-type')?.startsWith('multipart/form-data'))
    return issue('Expected a multipart form.')
  if (!(await limit(req.headers, 'listing:' + actor.email, 30)))
    return issue('Too many saves. Try again in a minute.', 429)
  const form = await req.formData().catch(() => null)
  if (!form) return issue('Could not read the form. Try smaller images.')
  try {
    const raw = Object.fromEntries(form)
    const { op, slug: app, ...values } = fields.parse(raw)
    const current = await db.listing.findUnique({
      where: { slug: app },
      select: { icon: true, art: true, screens: true, status: true, updatedAt: true, demo: true },
    })
    if (op === 'create' && current) return issue('This slug is already in use.', 409)
    if (
      op === 'update' &&
      (!current || (current.demo && !demo) || (actor.role !== 'ADMIN' && current.status !== 'DRAFT'))
    )
      return issue('You cannot edit this listing.', 403)
    if (current && current.updatedAt.toISOString() !== raw.revision)
      return issue('Another edit was saved. Reload before trying again.', 409)
    const info = op === 'create' ? details.parse(raw) : null
    if (
      info?.host &&
      (actor.role !== 'ADMIN' ||
        !(process.env.PUBLISHER_HOSTS || '')
          .split(',')
          .map((h) => h.trim())
          .includes(info.host))
    )
      return issue('Use an approved publisher host or leave it blank.')
    const extras = optionalDetails.parse(raw)
    let release: ReturnType<typeof initialRelease> | undefined
    if (info && raw.downloadChoice === 'link') {
      const owner = await db.publisher.findUnique({ where: { slug: toSlug(info.publisher) } })
      try {
        release = initialRelease(raw, info.packageId, owner ? owner.host : info.host || null)
      } catch {
        return issue('Check the official URL, version, version code, size and Android API level.')
      }
    }
    const images = await prepareImages(form, current)
    const data = { ...values, ...extras, ...images.fields }
    // Process media before entering the transaction. A failed save leaves the old gallery intact.
    await db.$transaction(
      async (tx) => {
        if (info) {
          const { publisher, category, host, packageId } = info
          const developer = toSlug(publisher),
            categoryId = toSlug(category)
          await tx.listing.create({
            data: {
              ...data,
              slug: app,
              packageId,
              releases: release ? { create: release } : undefined,
              publisher: {
                connectOrCreate: {
                  where: { slug: developer },
                  create: { slug: developer, name: publisher, host: host || null },
                },
              },
              category: {
                connectOrCreate: {
                  where: { slug: categoryId },
                  create: { slug: categoryId, name: category },
                },
              },
            },
          })
        } else if (current) {
          await tx.listing.update({
            where: {
              slug: app,
              updatedAt: current.updatedAt,
              ...(actor.role === 'ADMIN' ? {} : { status: 'DRAFT' }),
            },
            data: { ...data, ...(images.fields.art ? {} : { featured: null }) },
          })
          await tx.listingImage.deleteMany({ where: { appSlug: app, id: { notIn: images.retained } } })
        }
        if (images.pending.length)
          await tx.listingImage.createMany({
            data: images.pending.map((img) => ({ ...img, appSlug: app })),
          })
        await tx.audit.create({ data: { action: op, target: app, actor: actor.email } })
      },
      { isolationLevel: 'Serializable', timeout: 20000 },
    )
    revalidateTag('catalog', { expire: 0 })
    return Response.json({ slug: app })
  } catch (error) {
    if (error instanceof ListingError) return issue(error.message)
    if (error instanceof z.ZodError && error.issues[0]?.code === 'custom')
      return issue(error.issues[0].message)
    if (error instanceof z.ZodError)
      return issue('Check the ' + String(error.issues[0].path[0] || 'listing') + ' field and try again.')
    const code = (error as { code?: string })?.code
    if (code === 'P2002') return issue('This slug or package ID is already in use.', 409)
    if (code === 'P2025' || code === 'P2034')
      return issue('Listing changed. Reload it before saving again.', 409)
    console.error('Listing save failed', error instanceof Error ? error.name : 'unknown', code)
    return issue('Could not save the listing. Please try again.', 500)
  }
}
