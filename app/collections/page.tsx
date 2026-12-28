import { Sets } from '@/components/Blocks'
import { catalog } from '@/lib/catalog'
import { pageMeta } from '@/lib/meta'
export const metadata = pageMeta('Curated Collections', '/collections')
export default async function Page() {
  return (
    <div className="stack">
      <h1>Curated Collections</h1>
      <Sets items={await catalog()} />
    </div>
  )
}
