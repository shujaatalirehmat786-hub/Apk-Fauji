import type { Variant, Listing, Publisher, Release } from '@prisma/client'
export const maxBytes = 200 * 1024 * 1024
export function approved(
  url: string | null,
  host: string | null,
  packageId: string,
  approvedHosts = process.env.PUBLISHER_HOSTS || '',
) {
  if (!url) return null
  try {
    const link = new URL(url)
    if (link.protocol !== 'https:' || link.username || link.password || link.port || link.hash)
      return null
    if (link.hostname === 'play.google.com') {
      if (link.pathname !== '/store/apps/details' || link.search !== '?id=' + packageId) return null
      return link.href
    }
    if (
      !host ||
      link.hostname !== host ||
      !approvedHosts
        .split(',')
        .map((s) => s.trim())
        .includes(host)
    )
      return null
    return link.href
  } catch {
    return null
  }
}
export function hosting() {
  return process.env.ENABLE_HOSTING === 'true' && !!process.env.S3_BUCKET && !!process.env.S3_REGION
}
export function passed(v: Variant) {
  return (
    v.format === 'APK' &&
    v.scan === 'PASSED' &&
    !!v.permissionRef?.trim() &&
    !!v.objectKey &&
    !!v.checkedAt &&
    !!v.evidence &&
    !!v.expectedSigner &&
    v.signer === v.expectedSigner &&
    /^[a-f0-9]{64}$/.test(v.signer) &&
    !!v.sha256 &&
    /^[a-f0-9]{64}$/.test(v.sha256) &&
    v.objectKey === 'approved/' + v.sha256 + '.apk'
  )
}
export function allowed(
  v: Variant,
  a: Pick<Listing, 'demo' | 'packageId'> & { publisher: Pick<Publisher, 'host'> },
) {
  if (a.demo) return false
  return v.sourceUrl ? !!approved(v.sourceUrl, a.publisher.host, a.packageId) : hosting() && passed(v)
}
type Entry = Variant & { release: Release & { app: Listing & { publisher: Publisher } } }
export function destination(v: Entry | null, demo: boolean) {
  if (
    !v ||
    v.status !== 'PUBLISHED' ||
    v.release.status !== 'PUBLISHED' ||
    v.release.app.status !== 'PUBLISHED' ||
    (v.release.app.demo && !demo)
  )
    return null
  const a = v.release.app
  if (!allowed(v, a)) return null
  if (v.sourceUrl) return { external: approved(v.sourceUrl, a.publisher.host, a.packageId), key: null }
  return { external: null, key: v.objectKey }
}
export function uploadIssue(
  name: string,
  bytes: number,
  format: string,
  rights: string | null,
  signer: string | null,
) {
  if (!/^[\w.-]+\.apk$/i.test(name) || format !== 'APK') return 'Standalone APK files only.'
  if (!Number.isSafeInteger(bytes) || bytes < 4 || bytes > maxBytes)
    return 'File must be between 4 bytes and 200 MiB.'
  if (!rights?.trim() || !signer || !/^[a-f0-9]{64}$/.test(signer))
    return 'Distributor permission and a trusted SHA-256 signing fingerprint are required.'
  return null
}
