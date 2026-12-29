'use server'
import { redirect } from 'next/navigation'
import { headers, cookies } from 'next/headers'
import { revalidateTag } from 'next/cache'
import { z } from 'zod'
import { db } from '@/lib/db'
import { limit } from '@/lib/http'
import { user, newSession } from '@/lib/session'
import { verify } from '@/lib/password'
import { allowed, approved } from '@/lib/policy'
import { releaseFields } from '@/lib/details'
import { abis } from '@/lib/find'
import type { Prisma } from '@prisma/client'
export async function login(form: FormData) {
  if (!(await limit(await headers(), 'login', 10, 300)))
    redirect('/admin?error=Wait+five+minutes+before+trying+again')
  const email = String(form.get('email')).toLowerCase().trim()
  const a = await db.account.findUnique({ where: { email } })
  const valid = verify(
    String(form.get('password')).slice(0, 300),
    a?.password ?? 'empty.' + '0'.repeat(128),
  )
  if (!a || !a.enabled || !valid) redirect('/admin?error=Invalid+credentials')
  await newSession(a.email)
  await db.audit.create({ data: { actor: a.email, action: 'login', target: 'admin' } })
  redirect('/admin')
}
export async function logout() {
  ;(await cookies()).delete('fauji-admin')
  redirect('/admin')
}
const slug = z
  .string()
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
  .max(90)

const split = (s: string) =>
  s
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
class Invalid extends Error {}
function reject(reason: string): never {
  throw new Invalid(reason)
}
async function edit(tx: Prisma.TransactionClient, actor: { role: string; email: string }, f: FormData) {
  const get = (key: string) => String(f.get(key) ?? '').trim()
  const form = Object.fromEntries(f)
  const op = get('op'),
    app = slug.parse(get('slug')),
    id = get('id')
  const admin = actor.role === 'ADMIN'
  if (!admin && !['release', 'variant'].includes(op)) reject('Administrator access required.')
  const a = await tx.listing.findUnique({ where: { slug: app }, include: { publisher: true } })
  if (!a) reject('Listing not found.')
  if (!admin && a.status !== 'DRAFT') reject('Editors may only modify drafts.')
  if (op === 'curate') {
    const position = z.coerce.number().int().nonnegative().max(10000).parse(get('priority'))
    const slot = z.coerce.number().int().min(0).max(8).parse(get('featured'))
    if (slot && !a.art) reject('Add a banner image first.')
    if (slot) await tx.listing.updateMany({ where: { featured: slot }, data: { featured: null } })
    await tx.listing.update({
      where: { slug: app },
      data: { featured: slot || null, priority: position },
    })
  } else if (op === 'release') {
    const { released, ...fields } = releaseFields.parse(form)
    await tx.release.create({
      data: {
        ...fields,
        appSlug: app,
        released: released ? new Date(released) : new Date(),
        updateDate: released ? new Date(released) : null,
        permissions: split(get('permissions')),
        permissionsKnown: get('known') === 'on',
      },
    })
  } else if (op === 'update-date') {
    const date = get('released')
    const result = await tx.release.updateMany({
      where: { appSlug: app, id },
      data: { updateDate: date ? new Date(z.iso.date().parse(date)) : null },
    })
    if (!result.count) reject('Unknown release.')
    await tx.listing.update({ where: { slug: app }, data: { updatedAt: new Date() } })
  } else if (op === 'variant') {
    if (!(await tx.release.findFirst({ where: { id, appSlug: app } }))) reject('Unknown release.')
    const ext = get('sourceUrl'),
      format = z.enum(['APK', 'XAPK']).parse(get('format'))
    const url = approved(ext, a.publisher.host, a.packageId)
    if (ext && !url) reject('Use the exact Google Play package URL or an approved publisher host.')
    const permissionRef = get('permissionRef').slice(0, 500) || null,
      expectedSigner = get('expectedSigner').toLowerCase().replaceAll(':', '') || null
    if (
      !url &&
      (!admin ||
        format !== 'APK' ||
        !permissionRef ||
        !expectedSigner ||
        !/^[0-9a-f]{64}$/.test(expectedSigner))
    )
      reject(
        'Hosting needs permission and a trusted signing fingerprint. Split bundles require a publisher link.',
      )
    await tx.variant.create({
      data: {
        releaseId: id,
        sourceUrl: url,
        format,
        permissionRef: url ? null : permissionRef,
        expectedSigner: url ? null : expectedSigner,
        abi: z.enum(['universal', ...abis]).parse(get('abi')),
        minApi: z.coerce.number().int().min(1).max(100).parse(get('api')),
        size: z.coerce.number().positive().max(50000).parse(get('size')),
      },
    })
  } else if (op === 'publish-file' || op === 'withdraw-file') {
    const v = await tx.variant.findFirst({ where: { id, release: { appSlug: app } } })
    if (!v) reject('File not found.')
    if (op === 'publish-file' && !allowed(v, a))
      reject('No approved publisher link or completed file checks. Demo uploads cannot be published.')
    await tx.variant.update({
      where: { id },
      data: { status: op === 'publish-file' ? 'PUBLISHED' : 'WITHDRAWN' },
    })
    if (op === 'publish-file')
      await tx.release.update({
        where: { id: v.releaseId },
        data: { status: 'PUBLISHED' },
      })
    else if (!(await tx.variant.count({ where: { releaseId: v.releaseId, status: 'PUBLISHED' } })))
      await tx.release.update({ where: { id: v.releaseId }, data: { status: 'WITHDRAWN' } })
  } else if (op === 'publish' || op === 'withdraw') {
    const visible = op === 'publish'
    if (visible) {
      const files = await tx.variant.findMany({
        where: { status: 'PUBLISHED', release: { appSlug: app, status: 'PUBLISHED' } },
      })
      if (!files.length || (!a.demo && !files.every((v) => allowed(v, a))))
        reject('Publish at least one approved file first. Withdraw any blocked files.')
    }
    await tx.listing.update({
      where: { slug: app },
      data: { status: visible ? 'PUBLISHED' : 'WITHDRAWN' },
    })
  } else if (op === 'resolve') {
    const changed = await tx.report.updateMany({
      where: { id, appSlug: app },
      data: { resolved: true },
    })
    if (!changed.count) reject('Report not found.')
  } else reject('Unknown action.')
  await tx.audit.create({ data: { actor: actor.email, action: op, target: app + (id ? '/' + id : '') } })
  return app
}
export async function mutate(form: FormData) {
  const actor = await user()
  if (!actor) redirect('/admin')
  let target = '/admin'
  try {
    const saved = await db.$transaction((tx) => edit(tx, actor, form), {
      isolationLevel: 'Serializable',
      timeout: 15000,
    })
    target += '?app=' + saved + '&saved=1'
    revalidateTag('catalog', { expire: 0 })
  } catch (error) {
    const message =
      error instanceof Invalid
        ? error.message
        : error instanceof z.ZodError
          ? 'Check the form fields and media paths.'
          : 'Could not save. Check for a duplicate or concurrent edit and try again.'
    target +=
      '?error=' +
      encodeURIComponent(message) +
      '&app=' +
      encodeURIComponent(String(form.get('slug') ?? ''))
  }
  redirect(target)
}
