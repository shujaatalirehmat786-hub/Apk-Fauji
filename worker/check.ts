import 'dotenv/config'
import { createHash } from 'node:crypto'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { mkdtemp, writeFile, unlink, rmdir } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { GetObjectCommand, PutObjectCommand } from '@aws-sdk/client-s3'
import { db } from '../lib/db'
import { storage, bucket } from '../lib/storage'
import { hosting, maxBytes, uploadIssue } from '../lib/policy'
import { inspectArchive, inspectMetadata, inspectSignature } from './archive'
const exec = promisify(execFile)
async function run(tool: string, args: string[]) {
  const { stdout, stderr } = await exec(tool, args, {
    timeout: 150000,
    maxBuffer: 4 * 1024 * 1024,
    windowsHide: true,
    encoding: 'utf8',
  })
  if (stderr.trim()) throw Error('Checker emitted diagnostics')
  return stdout
}
async function checkOne() {
  const v = await db.variant.findFirst({
    where: { status: 'DRAFT', scan: 'PENDING' },
    include: { release: { include: { app: true } } },
  })
  if (!v) return false
  const claim = await db.variant.updateMany({
    where: { id: v.id, scan: 'PENDING', status: 'DRAFT' },
    data: { scan: 'CHECKING', checkedAt: new Date() },
  })
  if (!claim.count) return true
  const where = {
    id: v.id,
    objectKey: v.objectKey ?? undefined,
    status: 'DRAFT' as const,
    scan: 'CHECKING' as const,
  }
  const s3 = storage(),
    dir = await mkdtemp(join(tmpdir(), 'fauji-')),
    file = join(dir, 'package.apk')
  let stage = 'quarantine'
  try {
    if (
      !v.objectKey?.startsWith('quarantine/') ||
      v.release.app.demo ||
      v.sourceUrl ||
      !v.expectedSigner
    )
      throw Error('Not eligible')
    const input = await s3.send(new GetObjectCommand({ Bucket: bucket(), Key: v.objectKey }))
    if (
      !input.Body ||
      !input.ContentLength ||
      input.ContentLength > maxBytes ||
      uploadIssue('package.apk', input.ContentLength, v.format, v.permissionRef, v.expectedSigner)
    )
      throw Error('Invalid object')
    const bytes = await input.Body.transformToByteArray()
    if (bytes.length !== input.ContentLength) throw Error('Truncated object')
    const sha256 = createHash('sha256').update(bytes).digest('hex')
    await writeFile(file, bytes, { mode: 0o400, flag: 'wx' })
    stage = 'archive checks'
    const native = await inspectArchive(file)
    stage = 'package identity'
    const output = await run(process.env.AAPT_PATH || 'aapt', ['dump', 'badging', file])
    inspectMetadata(
      output,
      { ...v, packageId: v.release.app.packageId, code: v.release.code, version: v.release.version },
      native,
    )
    stage = 'signature verification'
    const signature = await run(process.env.APKSIGNER_PATH || 'apksigner', [
      'verify',
      '--verbose',
      '--print-certs',
      '-Werr',
      file,
    ])
    const signer = inspectSignature(signature, v.expectedSigner)
    stage = 'malware scan'
    const scanner = process.env.CLAMSCAN_PATH || 'clamscan'
    const result = await run(scanner, [
      '--max-filesize=220M',
      '--max-scansize=700M',
      '--max-files=31000',
      '--alert-exceeds-max=yes',
      '--fail-if-cvd-older-than=2',
      file,
    ])
    if (
      !result.includes(file + ': OK') ||
      !/Scanned files: 1\b/.test(result) ||
      !/Infected files: 0\b/.test(result)
    )
      throw Error('No conclusive scan')
    const engine = await run(scanner, ['--version'])
    stage = 'private storage'
    const key = 'approved/' + sha256 + '.apk'
    await s3.send(
      new PutObjectCommand({
        Bucket: bucket(),
        Key: key,
        Body: bytes,
        ContentType: 'application/vnd.android.package-archive',
        ChecksumSHA256: Buffer.from(sha256, 'hex').toString('base64'),
      }),
    )
    await db.variant.update({
      where,
      data: {
        size: Math.max(0.01, Number((bytes.length / 1000000).toFixed(2))),
        objectKey: key,
        scan: 'PASSED',
        signer,
        sha256,
        checkedAt: new Date(),
        evidence: JSON.stringify({
          source: v.objectKey,
          sha256,
          bytes: bytes.length,
          signer,
          packageId: v.release.app.packageId,
          versionCode: v.release.code,
          scanner: engine.trim(),
          result: 'No detections',
          signature: signature.slice(0, 3000),
        }),
      },
    })
  } catch {
    await db.variant.updateMany({
      where,
      data: {
        scan: 'FAILED',
        checkedAt: new Date(),
        evidence:
          'Blocked at ' + stage + '. Inspect the isolated worker and retry with a reviewed file.',
      },
    })
    console.error('Rejected', v.id, stage)
  } finally {
    await unlink(file).catch(() => {})
    await rmdir(dir).catch(() => {})
    s3.destroy()
  }
  return true
}
async function main() {
  if (!hosting() || process.env.DEMO_MODE !== 'false')
    throw Error('Worker requires configured private hosting and DEMO_MODE=false')
  do {
    await db.variant.updateMany({
      where: { scan: 'CHECKING', checkedAt: { lt: new Date(Date.now() - 30 * 60 * 1000) } },
      data: { scan: 'FAILED', evidence: 'Check timed out. Re-upload for review.' },
    })
    const work = await checkOne()
    if (!work) await new Promise((resolve) => setTimeout(resolve, 5000))
  } while (!process.argv.includes('--once'))
}
main().finally(() => db.$disconnect())
