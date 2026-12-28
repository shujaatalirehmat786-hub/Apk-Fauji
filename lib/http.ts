import { db, base } from './db'
import { createHash } from 'node:crypto'
export function sameOrigin(h: Headers) {
  return h.get('origin') === new URL(base).origin
}
export async function limit(h: Headers, scope: string, max: number, seconds = 60) {
  const ip = process.env.TRUST_PROXY === 'true' ? h.get('x-real-ip') || 'shared' : 'shared'
  const bucket = Math.floor(Date.now() / (seconds * 1000))
  const id = createHash('sha256').update([scope, ip, bucket].join('|')).digest('hex')
  const { count } = await db.rate.upsert({
    where: { id },
    create: { id, expires: new Date((bucket + 1) * seconds * 1000) },
    update: { count: { increment: 1 } },
  })
  if (Math.random() < 0.02) await db.rate.deleteMany({ where: { expires: { lt: new Date() } } })
  return count <= max
}
