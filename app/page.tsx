import { catalog, guides, card } from '@/lib/catalog'
import { categories, find, ranked } from '@/lib/find'
import { demo } from '@/lib/db'
import { pageMeta } from '@/lib/meta'
import { Highlights } from '@/components/Discover'
import { Tile, Row, Heading, Guides, Sets, CategoryLinks, Empty } from '@/components/Blocks'
import { Flame, LayoutGrid, History, Feather, Library, Newspaper } from 'lucide-react'
export const metadata = pageMeta('Android apps and games', '/')
export default async function Home() {
  const [items, articles] = await Promise.all([catalog(), guides()])
  const curated = items.filter((a) => a.featured).sort((a, b) => Number(a.featured) - Number(b.featured))
  const features = curated.length ? curated : items.slice(0, 3)
  const games = items.filter((a) => a.kind === 'Games'),
    apps = items.filter((a) => a.kind === 'Apps')
  const picks = Object.fromEntries(
    ['Games', 'Apps'].map((k) => [k, ranked(items, k).slice(0, 5).map(card)]),
  )
  const trending = demo
    ? [3, 1, 0, 2, 5, 4].flatMap((i) => games.filter((a) => a.priority === i))
    : games.slice(0, 6)
  const sections = [
    {
      name: 'Trending Games',
      icon: <Flame fill="#ff6b31" color="#ff6b31" size={24} />,
      href: '/games',
      rows: trending.length ? trending : games.slice(0, 6),
    },
    {
      name: 'Popular Apps',
      icon: <LayoutGrid className="green" size={22} />,
      href: '/apps',
      rows: apps.slice(0, 6),
    },
    {
      name: 'Recently Updated',
      icon: <History className="green" size={22} />,
      href: '/search?sort=date',
      rows: find(items, { sort: 'date' }).slice(0, 9),
    },
    {
      name: 'Under 50 MB',
      icon: <Feather className="green" size={22} />,
      href: '/search?size=50',
      rows: find(items, { size: '50' }).slice(0, 6),
    },
  ]
  return (
    <div className="home">
      {features.length ? (
        <Highlights
          features={features.map(({ name, slug, kind, art, tagline }) => ({
            name,
            slug,
            kind,
            art,
            tagline,
          }))}
          picks={picks}
        />
      ) : (
        <Empty
          title="New listings are on the way"
          body="Explore our Android guides in the meantime."
          href="/guides"
          label="Read guides"
        />
      )}
      {sections.map(({ name, href, rows, icon }, i) =>
        rows.length ? (
          <section className="panel shelf" key={name}>
            <Heading title={name} href={href} icon={icon} />
            {i === 2 ? (
              <div className="thirds">
                {rows.map((a) => (
                  <Row item={a} key={a.slug} />
                ))}
              </div>
            ) : (
              <div className="tiles">
                {rows.map((a) => (
                  <Tile item={a} key={a.slug} />
                ))}
              </div>
            )}
          </section>
        ) : null,
      )}
      {!!items.length && (
        <section className="stack">
          <h2>Browse by category</h2>
          <CategoryLinks items={categories(items)} />
        </section>
      )}
      {items.some((a) => a.collections.length > 0) && (
        <section className="stack">
          <Heading title="Curated Collections" icon={<Library size={22} />} href="/collections" />
          <Sets items={items} />
        </section>
      )}
      <section className="stack">
        <Heading title="Android Guides" icon={<Newspaper size={22} />} href="/guides" />
        <Guides articles={articles} />
      </section>
    </div>
  )
}
