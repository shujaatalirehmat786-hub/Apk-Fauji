import { cookies } from 'next/headers'
import { createHmac, timingSafeEqual } from 'node:crypto'
import { db, base } from './db'
function sign(data: string) {
  const secret = process.env.SESSION_SECRET
  if (!secret || secret.length < 32)
    throw new Error('Set SESSION_SECRET to at least 32 random characters')
  return createHmac('sha256', secret).update(data).digest('base64url')
}
export async function newSession(email: string) {
  const value = Buffer.from(JSON.stringify({ email, expires: Date.now() + 8 * 3600000 })).toString(
    'base64url',
  )
  ;(await cookies()).set('fauji-admin', value + '.' + sign(value), {
    sameSite: 'strict',
    secure: base.startsWith('https:'),
    httpOnly: true,
    maxAge: 28800,
    path: '/',
  })
}
export async function user() {
  const token = (await cookies()).get('fauji-admin')?.value
  if (!token) return null
  const [data, sig] = token.split('.')
  if (!data || !sig) return null
  const expected = Buffer.from(sign(data))
  if (expected.length !== Buffer.byteLength(sig) || !timingSafeEqual(expected, Buffer.from(sig)))
    return null
  const { email, expires } = JSON.parse(Buffer.from(data, 'base64url').toString())
  if (Date.now() >= expires) return null
  return db.account.findFirst({ where: { email, enabled: true }, select: { email: true, role: true } })
}
