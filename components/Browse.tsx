import { catalog } from '@/lib/catalog'
import { categories, find, ranked, score, type Params } from '@/lib/find'
import { Crumbs, Row, Empty, Tile, Heading } from './Blocks'
import { Filter } from './Filter'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { pageMeta } from '@/lib/meta'
export type BrowseProps = { params: Promise<{ slug: string }>; searchParams: Promise<Params> }
const titles: Record<string, string> = {
  apps: 'Apps',
  games: 'Games',
  charts: 'Top Charts',
  search: 'Search',
}
export async function browse(page: string, { params, searchParams }: BrowseProps) {
  const [all, { slug }, query] = await Promise.all([catalog(), params, searchParams])
  const p: Params = Object.fromEntries(
    Object.entries(query)
      .filter(([, v]) => typeof v === 'string' && v)
      .map(([k, v]) => [k, v?.slice(0, 100)]),
  )
  const route = '/' + page + (slug ? '/' + slug : '')
  let list = all,
    title = titles[page],
    description = ''
  if (page === 'apps' || page === 'games') list = all.filter((a) => a.kind === title)
  if (page === 'charts') {
    p.type = p.type === 'Apps' ? 'Apps' : 'Games'
    list = ranked(all, p.type)
    description =
      'Weekly editorial picks · Ranked by the APK Fauji team until enough download activity is available.'
  }
  if (page === 'search')
    title = p.q
      ? 'Results for “' + p.q + '”'
      : p.sort === 'date'
        ? 'Recently Updated'
        : p.size === '50'
          ? 'Under 50 MB'
          : 'Search apps and games'
  if (page === 'collections') {
    list = all.filter((a) => a.collections.some((c) => c.slug === slug))
    const c = list[0]?.collections.find((c) => c.slug === slug)
    if (!c) notFound()
    title = c.title
    description = c.description
  }
  if (page === 'developer' || page === 'category') {
    const field = page === 'developer' ? 'publisher' : 'category'
    list = all.filter((a) => a[field].slug === slug)
    if (!list[0]) notFound()
    title = list[0][field].name
  }
  const results = find(list, p)
  const pages = Math.ceil(results.length / 12),
    number = Math.max(1, Math.min(pages, Math.floor(Number(p.page)) || 1))
  const entries = results.slice((number - 1) * 12, number * 12)
  const typo = p.q && results[0] && score(results[0], p.q) < 70
  const href = (n: number) =>
    route + '?' + new URLSearchParams({ ...(p as Record<string, string>), page: String(n) })
  const suggestions =
    page === 'search' && results.length < 4
      ? all
          .filter((a) => !results.includes(a) && (!results.length || a.kind === results[0].kind))
          .slice(0, 6)
      : []
  const meta = pageMeta(
    title,
    route,
    description || undefined,
    page === 'search' || Object.keys(query).length > 0,
  )
  return {
    meta,
    content: (
      <div className="stack">
        <Crumbs parts={[[title]]} />
        <div className="between wrap">
          <h1>{title}</h1>
          <small>
            {results.length} {results.length === 1 ? 'result' : 'results'}
          </small>
        </div>
        {description && <p>{description}</p>}
        <Filter route={route} cats={categories(list)} p={p} />
        {typo && (
          <p>
            Closest matches shown. Try{' '}
            <Link className="green underline" href={'/search?q=' + encodeURIComponent(results[0].name)}>
              {results[0].name}
            </Link>
            .
          </p>
        )}
        {entries.length ? (
          <section className="panel results">
            {entries.map((a, i) => (
              <Row
                key={a.slug}
                item={a}
                number={page === 'charts' ? (number - 1) * 12 + i + 1 : undefined}
              />
            ))}
          </section>
        ) : (
          <Empty
            title="No matches"
            body="Try a shorter name, publisher or package ID, or clear the filters."
            href={route}
            label="Clear filters"
          />
        )}
        {suggestions.length > 0 && (
          <section className="panel shelf">
            <Heading title="Explore more" href={suggestions[0].kind === 'Apps' ? '/apps' : '/games'} />
            <div className="tiles">
              {suggestions.map((a) => (
                <Tile key={a.slug} item={a} />
              ))}
            </div>
          </section>
        )}
        {pages > 1 && (
          <nav className="between" aria-label="Pagination">
            {number > 1 ? (
              <Link className="secondary" href={href(number - 1)}>
                Previous
              </Link>
            ) : (
              <span />
            )}
            <small>
              Page {number} of {pages}
            </small>
            {number < pages ? (
              <Link className="secondary" href={href(number + 1)}>
                Next
              </Link>
            ) : (
              <span />
            )}
          </nav>
        )}
      </div>
    ),
  }
}
