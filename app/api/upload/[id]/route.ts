import { randomUUID } from 'node:crypto'
import { PutObjectCommand } from '@aws-sdk/client-s3'
import { sameOrigin, limit } from '@/lib/http'
import { user } from '@/lib/session'
import { db } from '@/lib/db'
import { storage, bucket } from '@/lib/storage'
import { hosting, uploadIssue } from '@/lib/policy'
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const actor = await user()
  if (!sameOrigin(req.headers) || actor?.role !== 'ADMIN')
    return new Response('Access denied.', { status: 403 })
  if (!(await limit(req.headers, 'uploads', 5, 300)))
    return new Response('Upload limit reached.', { status: 429 })
  const { id } = await params
  const v = await db.variant.findFirst({
    where: {
      id,
      status: 'DRAFT',
      sourceUrl: null,
      scan: { in: ['NONE', 'FAILED'] },
      release: { app: { demo: false } },
    },
  })
  if (!v) return new Response('No eligible upload draft.', { status: 400 })
  const bytes = Number(req.headers.get('content-length'))
  const issue = uploadIssue(
    req.headers.get('x-filename') || '',
    bytes,
    v.format,
    v.permissionRef,
    v.expectedSigner,
  )
  if (issue || req.headers.get('content-type') !== 'application/octet-stream')
    return new Response(issue || 'Expected binary file.', { status: 400 })
  if (!hosting()) return new Response('Hosting is disabled.', { status: 503 })
  const data = Buffer.from(await req.arrayBuffer())
  if (data.length !== bytes || data.readUInt32LE(0) !== 0x04034b50)
    return new Response('Invalid APK container.', { status: 400 })
  const key = 'quarantine/' + randomUUID() + '.apk'
  await storage().send(
    new PutObjectCommand({
      Bucket: bucket(),
      Key: key,
      Body: data,
      IfNoneMatch: '*',
      ContentType: 'application/octet-stream',
    }),
  )
  await db.$transaction(async (tx) => {
    await tx.variant.update({
      where: { id, status: 'DRAFT', scan: v.scan },
      data: { objectKey: key, scan: 'PENDING', evidence: null, checkedAt: null },
    })
    await tx.audit.create({ data: { actor: actor.email, action: 'quarantine', target: id } })
  })
  return new Response('Quarantined. Awaiting file checks.', { status: 201 })
}
