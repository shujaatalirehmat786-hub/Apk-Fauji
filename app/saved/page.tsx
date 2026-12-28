import { catalog, card } from '@/lib/catalog'
import { Saved } from '@/components/Discover'
import { pageMeta } from '@/lib/meta'
export const metadata = pageMeta('Saved apps', '/saved', undefined, true)
export default async function Page() {
  return (
    <div className="centercol stack">
      <h1>Saved apps</h1>
      <p>Bookmarks and update indicators are stored on this device.</p>
      <Saved items={(await catalog()).map(card)} />
    </div>
  )
}
