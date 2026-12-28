import { scryptSync, randomBytes, timingSafeEqual } from 'node:crypto'
export function encode(password: string, salt = randomBytes(16).toString('hex')) {
  return salt + '.' + scryptSync(password, salt, 64).toString('hex')
}
export function verify(password: string, digest: string) {
  const candidate = encode(password, digest.split('.')[0])
  return (
    candidate.length === digest.length && timingSafeEqual(Buffer.from(candidate), Buffer.from(digest))
  )
}
