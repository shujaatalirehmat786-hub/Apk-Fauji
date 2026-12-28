import { Guides } from '@/components/Blocks'
import { guides } from '@/lib/catalog'
import { pageMeta } from '@/lib/meta'
export const metadata = pageMeta('Android Guides', '/guides')
export default async function Page() {
  return (
    <div className="stack">
      <h1>Android Guides</h1>
      <Guides articles={await guides()} />
    </div>
  )
}
