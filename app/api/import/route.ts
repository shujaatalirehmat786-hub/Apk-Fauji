import { randomUUID } from 'node:crypto'
import { z } from 'zod'
import { user } from '@/lib/session'
import { limit, sameOrigin } from '@/lib/http'
import { db } from '@/lib/db'
import { hosting } from '@/lib/policy'
import { defaultIcon } from '@/lib/image-limits'
import { columns, maximumRows } from '@/lib/import-sheet'
import { inspectRows } from '@/lib/bulk'
import { articleCharacterLimit } from '@/lib/article'

const body = z.object({
  action: z.enum(['review', 'save']),
  rows: z
    .array(z.record(z.enum(columns), z.string().trim().max(articleCharacterLimit)))
    .min(1)
    .max(maximumRows),
})
const fail = (error: string, status = 400) => Response.json({ error }, { status })
export async function POST(req: Request) {
  const actor = await user()
  if (!sameOrigin(req.headers) || actor?.role !== 'ADMIN')
    return fail('Administrator access required.', 403)
  const bytes = Number(req.headers.get('content-length'))
  if (!bytes || bytes > 3000000) return fail('Split your spreadsheet into smaller batches.', 413)
  if (!(await limit(req.headers, 'import:' + actor.email, 30)))
    return fail('Please retry in one minute.', 429)
  const input = body.safeParse(await req.json().catch(() => null))
  if (!input.success) return fail('Check the spreadsheet fields and length.')
  const { rows, action } = input.data
  try {
    const [existing, publishers] = await Promise.all([
      db.listing.findMany({
        where: {
          OR: [
            { slug: { in: rows.map((r) => r.slug) } },
            { packageId: { in: rows.map((r) => r.packageId) } },
          ],
        },
        select: { slug: true, packageId: true },
      }),
      db.publisher.findMany({ select: { slug: true, host: true, name: true } }),
    ])
    const checks = inspectRows(rows, existing, publishers, hosting())
    if (rows.filter((r) => r.apkFile).length > 5) return fail('Select at most five APKs in a batch.')
    if (action === 'review' || checks.some((c) => c.errors.length))
      return Response.json({ checks: checks.map(({errors,tips})=>({errors,tips})) })
    const entries = rows.map((r, i) => ({ r, c: checks[i], releaseId: randomUUID(), id: randomUUID() }))
    await db.$transaction(
      async (tx) => {
        await tx.publisher.createMany({
          data: entries.map(({ r, c }) => ({ slug: c.developer, name: r.publisher })),
          skipDuplicates: true,
        })
        await tx.category.createMany({
          data: entries.map(({ r, c }) => ({ slug: c.categoryId, name: r.category })),
          skipDuplicates: true,
        })
        await tx.listing.createMany({
          data: entries.map(({ r, c }) => ({
            ...c.details,
            slug: r.slug,
            name: r.name,
            packageId: r.packageId,
            tagline: r.tagline,
            description: r.description.replace(/\r\n?/g, '\n'),
            kind: r.kind,
            seoTitle: r.seoTitle || null,
            seoDescription: r.seoDescription || null,
            developer: c.developer,
            categoryId: c.categoryId,
            icon: defaultIcon,
            screens: [],
          })),
        })
        const releases = entries.filter(({ c }) => c.hasRelease)
        if (releases.length)
          await tx.release.createMany({
            data: releases.map(({ r, releaseId }) => ({
              id: releaseId,
              appSlug: r.slug,
              version: r.version,
              code: Number(r.code),
              notes: r.notes,
              released: r.released ? new Date(r.released) : new Date(),
              updateDate: r.released ? new Date(r.released) : null,
              permissions: [],
              permissionsKnown: false,
            })),
          })
        if (releases.length)
          await tx.variant.createMany({
            data: releases.map(({ r, c, releaseId, id }) => ({
              id,
              releaseId,
              sourceUrl: c.sourceUrl,
              size: Number(r.sizeMB),
              minApi: r.minApi ? Number(r.minApi) : null,
              abi: r.abi,
              permissionRef: r.apkFile ? r.permissionRef : null,
              expectedSigner: r.apkFile ? c.signer : null,
            })),
          })
        await tx.audit.createMany({
          data: rows.map((r) => ({ actor: actor.email, action: 'import-draft', target: r.slug })),
        })
      },
      { timeout: 25000 },
    )
    return Response.json({
      created: entries.map(({ r, id }) => ({ slug: r.slug, name: r.name, id, file: r.apkFile })),
    })
  } catch (e) {
    console.error(
      'Catalog import failed',
      e instanceof Error ? e.name : 'Unknown',
      (e as { code?: string }).code,
    )
    if ((e as { code?: string }).code === 'P2002')
      return fail('A duplicate was saved during review. Refresh the review.', 409)
    return fail('Could not complete this batch. Check the catalog before retrying.', 500)
  }
}
