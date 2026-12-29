import { notFound } from 'next/navigation'
import Link from 'next/link'
import { Icon, BookmarkButton } from '@/components/Browser'
import { Gallery } from '@/components/Gallery'
import { MainAction, PhoneCheck } from '@/components/Versions'
import { Crumbs, Row, Heading } from '@/components/Blocks'
import { Report } from '@/components/Report'
import { catalog, listing } from '@/lib/catalog'
import { searchCopy } from '@/lib/seo'
import { pageMeta } from '@/lib/meta'
import { megabytes, shortDate, requirement } from '@/lib/find'
import { db } from '@/lib/db'
import { priceLabel } from '@/lib/details'
import { Description } from '@/components/Description'
import { Rating } from '@/components/Rating'
import { base } from '@/lib/db'
import { ChevronRight } from 'lucide-react'
type Props = { params: Promise<{ slug: string }> }
export async function generateMetadata({ params }: Props) {
  const a = await listing((await params).slug)
  if (!a) return {}
  const { title, description } = searchCopy(a)
  const meta = pageMeta(title, '/app/' + a.slug, description)
  const image = a.art || a.screens[0] || (a.icon.endsWith('.svg') ? '/share.png' : a.icon)
  return {
    ...meta,
    openGraph: { ...meta.openGraph, images: [{ url: base + image, alt: a.name }] },
    twitter: { card: 'summary_large_image' as const, title, description, images: [base + image] },
  }
}
const meanings: Record<string, string> = {
  Photos: 'Access selected photos for attachments.',
  Location: 'Read your location for nearby places or routes.',
  Storage: 'Read or write files on your device.',
  Network: 'Connect to online services.',
  Notifications: 'Send alerts to your device.',
}
export default async function Detail({ params }: Props) {
  const a = (await listing((await params).slug)) ?? notFound()
  const path = '/app/' + a.slug,
    r = a.releases[0],
    v = r.variants[0]
  const rating =
    a.ratingsEnabled && !a.demo
      ? await db.rating.aggregate({ where: { appSlug: a.slug }, _avg: { stars: true }, _count: true })
      : null
  const price = priceLabel(a.price, a.currency)
  const updated = r.updateDate
  const related = (await catalog())
    .filter((b) => b.kind === a.kind && b.slug !== a.slug)
    .sort((x, y) => Number(y.categoryId === a.categoryId) - Number(x.categoryId === a.categoryId))
    .slice(0, 4)
  const crumbs = [
    [a.kind, '/' + a.kind.toLowerCase()],
    [a.category.name, '/category/' + a.category.slug],
    [a.name, path],
  ]
  const graph = [
    {
      '@type': 'SoftwareApplication',
      name: a.name,
      url: base + path,
      image: base + a.icon,
      applicationCategory: a.kind === 'Games' ? 'GameApplication' : a.category.name,
      ...(a.screens.length ? { screenshot: a.screens.map((src) => base + src) } : {}),
      operatingSystem: 'Android',
      softwareVersion: r.version,
      author: { '@type': 'Organization', name: a.publisher.name },
      description: a.description.replace(/^(?:## |- )|\*\*/gm, ''),
      ...(a.firstRelease ? { datePublished: a.firstRelease.slice(0, 10) } : {}),
      ...(updated ? { dateModified: updated.slice(0, 10) } : {}),
      ...(a.tags.length ? { keywords: a.tags.join(', ') } : {}),
      ...(a.price !== null
        ? {
            offers: {
              '@type': 'Offer',
              price: a.price,
              ...(a.currency ? { priceCurrency: a.currency } : {}),
            },
          }
        : {}),
      ...(rating?._count
        ? {
            aggregateRating: {
              '@type': 'AggregateRating',
              ratingValue: rating._avg.stars,
              ratingCount: rating._count,
              bestRating: 5,
              worstRating: 1,
            },
          }
        : {}),
    },
    {
      '@type': 'BreadcrumbList',
      itemListElement: [['Home', '/'], ...crumbs].map(([name, url], i) => ({
        '@type': 'ListItem',
        position: i + 1,
        name,
        item: base + url,
      })),
    },
  ]
  return (
    <div className="stack">
      {!a.demo && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }).replace(
              /</g,
              '\\u003c',
            ),
          }}
        />
      )}
      <Crumbs parts={[...crumbs.slice(0, -1), [a.name]]} />
      <section className="panel identity">
        <Icon src={a.icon} size={112} eager />
        <div className="lead">
          <h1>{a.name}</h1>
          <Link className="green" href={'/developer/' + a.developer}>
            {a.publisher.name}
          </Link>
          <p>{a.tagline}</p>
          {price && <strong>{price}</strong>}
          {a.tags.length > 0 && (
            <div className="flex gap-2 wrap">
              {a.tags.map((t) => (
                <Link className="badge" key={t} href={'/search?q=' + encodeURIComponent(t)}>
                  {t}
                </Link>
              ))}
            </div>
          )}
        </div>
        <div className="actions">
          <MainAction app={a} />
          <BookmarkButton item={{ slug: a.slug, name: a.name, code: r.code }} />
        </div>
        <div className="specs">
          {[
            ['Version', 'v' + r.version],
            ['Format', v.format],
            ['File size', (r.variants.length > 1 ? 'From ' : '') + megabytes(v.size)],
            ['Requires', requirement(v.minApi)],
            ...(a.firstRelease ? [['Released', shortDate(a.firstRelease)]] : []),
            ...(updated ? [['Updated', shortDate(updated)]] : []),
          ].map(([k, x]) => (
            <div key={k}>
              <small>{k}</small>
              <strong>{x}</strong>
            </div>
          ))}
        </div>
      </section>
      <div className="columns">
        <div className="stack">
          {!!a.screens.length && (
            <section className="panel stack">
              <h2>{a.demo ? 'App previews' : 'Screenshots'}</h2>
              <Gallery name={a.name} images={a.screens} captions={a.screenLabels} />
            </section>
          )}
          {a.videoId && (
            <section className="panel stack">
              <h2>Gameplay video</h2>
              <iframe
                title={a.name + ' video'}
                src={'https://www.youtube-nocookie.com/embed/' + a.videoId}
                loading="lazy"
                allowFullScreen
                className="w-full aspect-video rounded-xl"
              />
            </section>
          )}
          <section className="panel stack">
            {r.notes && (
              <>
                <h2>What’s new in v{r.version}</h2>
                <p>{r.notes}</p>
              </>
            )}
            <h2>About {a.name}</h2>
            <Description text={a.description} />
            <h3>Permissions</h3>
            {!r.permissionsKnown ? (
              'Unknown'
            ) : r.permissions.length ? (
              <ul className="stack">
                {r.permissions.map((p) => (
                  <li key={p}>
                    <strong>{p}</strong>{' '}
                    <p>
                      {meanings[p] ||
                        'Requested by the app. Review the publisher’s explanation before allowing access.'}
                    </p>
                  </li>
                ))}
              </ul>
            ) : (
              'None listed'
            )}
          </section>
          {a.releases.length > 1 && (
            <section className="panel stack">
              <Heading title="Older versions" href={path + '/versions'} />
              {a.releases.slice(1, 5).map((b) => (
                <Link
                  key={b.id}
                  className="between"
                  href={path + '/versions?from=' + b.id + '&to=' + r.id + '#compare'}
                >
                  v{b.version} {b.updateDate ? ' · ' + shortDate(b.updateDate) : ''}
                  <span className="all">
                    Compare
                    <ChevronRight size={16} />
                  </span>
                </Link>
              ))}
            </section>
          )}
          <Report slug={a.slug} />
        </div>
        <aside className="stack">
          {rating && <Rating slug={a.slug} count={rating._count} average={rating._avg.stars} />}
          <PhoneCheck build={r} />
          <section className="panel stack">
            <h2>File information</h2>
            <small>Package ID</small>
            <code>{a.packageId}</code>
            <small>Source</small>
            <strong>
              {a.demo
                ? 'Demo listing · No files hosted'
                : v.sourceUrl
                  ? new URL(v.sourceUrl).hostname
                  : 'APK Fauji'}
            </strong>
            <Link className="green" href={path + '/versions'}>
              All releases and variants →
            </Link>
          </section>
          {!!related.length && (
            <section className="panel">
              <h2 className="mb-3">You might also like</h2>
              {related.map((b) => (
                <Row key={b.slug} item={b} />
              ))}
            </section>
          )}
        </aside>
      </div>
    </div>
  )
}
