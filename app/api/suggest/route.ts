import { catalog } from '@/lib/catalog'
import { find } from '@/lib/find'
export async function GET(request: Request) {
  const q = new URL(request.url).searchParams.get('q')?.slice(0, 100)
  return Response.json(
    q
      ? find(await catalog(), { q })
          .slice(0, 5)
          .map(({ slug, name, icon, publisher }) => ({ slug, name, icon, subtitle: publisher.name }))
      : [],
  )
}
