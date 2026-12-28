import { db, demo } from '@/lib/db'
import { user } from '@/lib/session'
import { z } from 'zod'
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  if (!z.uuid().safeParse(id).success) return new Response(null, { status: 404 })
  const row = await db.listingImage.findUnique({
    where: { id },
    select: {
      bytes: true,
      app: {
        select: {
          status: true,
          demo: true,
          releases: {
            where: { status: 'PUBLISHED', variants: { some: { status: 'PUBLISHED' } } },
            select: { id: true },
            take: 1,
          },
        },
      },
    },
  })
  if (!row || (!demo && row.app.demo)) return new Response(null, { status: 404 })
  const visible = row.app.status === 'PUBLISHED' && row.app.releases.length > 0
  if (!visible && !(await user())) return new Response(null, { status: 404 })
  return new Response(new Uint8Array(row.bytes), {
    headers: {
      'Content-Type': 'image/webp',
      'Cache-Control': visible ? 'private, no-cache' : 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  })
}
