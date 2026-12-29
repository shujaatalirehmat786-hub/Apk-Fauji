import Link from 'next/link'
import { ListingOptions, DescriptionEditor } from '@/components/Options'
import { Description } from '@/components/Description'
import { BulkImport } from '@/components/BulkImport'
import { db, demo, base } from '@/lib/db'
import { user } from '@/lib/session'
import { login, logout, mutate } from './actions'
import { hosting } from '@/lib/policy'
import { pageMeta } from '@/lib/meta'
import type { Listing } from '@prisma/client'
import { Icon } from '@/components/Browser'
import { ListingForm } from '@/components/ListingForm'
import { Gallery } from '@/components/Gallery'
import { Upload } from '@/components/Upload'
import { abis, android } from '@/lib/find'
export const metadata = pageMeta('Catalog admin', '/admin', undefined, true)
function Hidden({ op, slug, id }: { op: string; slug: string; id?: string }) {
  return (
    <>
      <input type="hidden" name="slug" value={slug} />
      <input type="hidden" name="op" value={op} />
      {id && <input type="hidden" name="id" value={id} />}
    </>
  )
}
function Act({ op, slug, id, title }: { op: string; slug: string; id?: string; title: string }) {
  return (
    <form className="inline-form" action={mutate}>
      <Hidden op={op} slug={slug} id={id} />
      <button className={'secondary ' + (op.startsWith('withdraw') ? 'danger' : '')}>{title}</button>
    </form>
  )
}
function Fields({ a }: { a?: Listing }) {
  return (
    <ListingForm
      base={base}
      key={a?.updatedAt.toISOString() || 'create'}
      initial={
        a
          ? {
              name: a.name,
              slug: a.slug,
              description: a.description,
              tagline: a.tagline,
              seoTitle: a.seoTitle,
              seoDescription: a.seoDescription,
              icon: a.icon,
              art: a.art,
              screens: a.screens,
              screenLabels: a.screenLabels,
              revision: a.updatedAt.toISOString(),
            }
          : undefined
      }
    >
      {a ? (
        <Hidden op="update" slug={a.slug} />
      ) : (
        <>
          <input name="op" type="hidden" value="create" />
          <label>
            Slug
            <input name="slug" placeholder="trail-notes" required />
          </label>
          <label>
            Package ID
            <input name="packageId" required />
          </label>
          <label>
            Publisher
            <input name="publisher" required />
          </label>
          <label>
            Publisher host (optional)
            <input name="host" placeholder="downloads.example.org" />
          </label>
          <label>
            Category
            <input name="category" required />
          </label>
        </>
      )}
      <label>
        Name
        <input name="name" required defaultValue={a?.name} />
      </label>
      <label>
        Type
        <select name="kind" defaultValue={a?.kind}>
          <option>Apps</option>
          <option>Games</option>
        </select>
      </label>
      <label className="full">
        Tagline
        <input name="tagline" minLength={4} maxLength={130} required defaultValue={a?.tagline} />
      </label>
      <DescriptionEditor value={a?.description} />
      <ListingOptions
        hosting={hosting()}
        initial={
          a
            ? {
                price: a.price,
                currency: a.currency,
                firstRelease: a.firstRelease?.toISOString().slice(0, 10) ?? '',
                videoId: a.videoId,
                tags: a.tags,
                ratingsEnabled: a.ratingsEnabled,
                trackClicks: a.trackClicks,
              }
            : undefined
        }
      />
    </ListingForm>
  )
}
export default async function Admin({
  searchParams,
}: {
  searchParams: Promise<{ app?: string; error?: string; saved?: string }>
}) {
  const actor = await user(),
    p = await searchParams
  const alert = p.error ? (
    <div className="notice warning" role="alert">
      {p.error}
    </div>
  ) : p.saved ? (
    <div className="notice" role="status">
      Changes saved
    </div>
  ) : null
  if (!actor)
    return (
      <form className="login panel stack" action={login}>
        <h1>Admin sign in</h1>
        {alert}
        <label>
          Email
          <input type="email" name="email" required autoComplete="username" />
        </label>
        <label>
          Password
          <input type="password" name="password" required autoComplete="current-password" />
        </label>
        <button className="primary">Sign in</button>
      </form>
    )
  const owner = actor.role === 'ADMIN'
  const [items, reports, events, a] = await Promise.all([
    db.listing.findMany({
      where: demo ? {} : { demo: false },
      select: { slug: true, name: true, icon: true, status: true },
      orderBy: { updatedAt: 'desc' },
    }),
    owner ? db.report.findMany({ where: { resolved: false }, orderBy: { createdAt: 'desc' } }) : [],
    owner ? db.audit.findMany({ take: 15, orderBy: { at: 'desc' } }) : [],
    p.app
      ? db.listing.findFirst({
          where: { slug: p.app, ...(demo ? {} : { demo: false }) },
          include: {
            publisher: true,
            ratings: { select: { stars: true } },
            releases: { orderBy: { code: 'desc' }, include: { variants: true } },
          },
        })
      : null,
  ])
  return (
    <div className="admin stack">
      <div className="between wrap">
        <h1>Catalog admin</h1>
        <small className="role">
          {actor.email} · {actor.role}
        </small>
        <form action={logout}>
          <button className="secondary">Sign out</button>
        </form>
      </div>
      <nav>
        <Link className="green" href="/admin">
          Listings ({items.length})
        </Link>
        {owner && (
          <>
            <Link className="green" href="/admin#reports">
              Reports ({reports.length})
            </Link>
            <Link className="green" href="/admin#audit">
              Audit log
            </Link>
          </>
        )}
      </nav>
      {alert}
      {!hosting() && (
        <div className="notice neutral">
          File hosting is off. Approved publisher and Google Play links are available for non-demo
          listings.
        </div>
      )}
      {!a ? (
        <>
          <details className="panel">
            <summary>Create a listing</summary>
            <Fields />
          </details>
          {owner && <BulkImport base={base} hosting={hosting()} />}
          <section className="panel results">
            {items.map((b) => (
              <Link className="rowlink py-3" key={b.slug} href={'/admin?app=' + b.slug}>
                <Icon src={b.icon} size={42} />
                <div>
                  <strong>{b.name}</strong>
                  <small>{b.status}</small>
                </div>
              </Link>
            ))}
          </section>
        </>
      ) : (
        <>
          <div className="panel stack" key={a.slug}>
            <div className="between wrap">
              <h2>Listing preview</h2>
              <span className="badge">{a.status}</span>
            </div>
            <div className="flex gap-4 items-center">
              <Icon src={a.icon} size={80} />
              <div>
                <h2>{a.name}</h2>
                <p>
                  {a.publisher.name} · {a.packageId}
                </p>
              </div>
            </div>
            <p>{a.tagline}</p>
            <Description text={a.description} />
            {a.trackClicks && (
              <small>
                Official link clicks · {a.linkClicks} / APK requests · {a.apkRequests}
              </small>
            )}
            {a.ratingsEnabled && (
              <small>
                Ratings · {a.ratings.length} votes
                {a.ratings.length
                  ? ' · ' +
                    (a.ratings.reduce((sum, v) => sum + v.stars, 0) / a.ratings.length).toFixed(1) +
                    ' / 5'
                  : ''}
              </small>
            )}
            {a.screens.length > 0 && (
              <details className="preview-screens">
                <summary>Screenshot gallery ({a.screens.length})</summary>
                <Gallery name={a.name} images={a.screens} captions={a.screenLabels} />
              </details>
            )}
            <div className="flex gap-3 flex-wrap">
              {a.status === 'PUBLISHED' && (
                <Link className="secondary" href={'/app/' + a.slug}>
                  View listing
                </Link>
              )}
              {owner && (
                <Act
                  slug={a.slug}
                  op={a.status === 'PUBLISHED' ? 'withdraw' : 'publish'}
                  title={a.status === 'PUBLISHED' ? 'Withdraw listing' : 'Publish listing'}
                />
              )}
            </div>
            {(owner || a.status === 'DRAFT') && (
              <details>
                <summary>Edit listing</summary>
                <Fields a={a} />
              </details>
            )}
            {owner && (
              <details>
                <summary>Homepage placement</summary>
                <form action={mutate} className="admin-grid">
                  <Hidden slug={a.slug} op="curate" />
                  <label>
                    Banner slot (0 to remove)
                    <input
                      type="number"
                      min={0}
                      max={8}
                      name="featured"
                      defaultValue={a.featured || 0}
                    />
                  </label>
                  <label>
                    Display order (lowest first)
                    <input type="number" min={0} name="priority" defaultValue={a.priority} />
                  </label>
                  <button className="secondary">Save placement</button>
                </form>
              </details>
            )}
          </div>
          <section className="panel stack">
            <h2>Releases</h2>
            {!a.releases.length && <p>Add a release and an approved download source before publishing.</p>}
            {(owner || a.status === 'DRAFT') && (
              <details>
                <summary>Add release</summary>
                <form action={mutate} className="admin-grid">
                  <Hidden op="release" slug={a.slug} />
                  <label>
                    Version
                    <input name="version" required />
                  </label>
                  <label>
                    Version code
                    <input type="number" min={1} name="code" required />
                  </label>
                  <label>
                    Version update date (optional)
                    <input type="date" name="released" />
                  </label>
                  <label className="full">
                    Release notes
                    <textarea name="notes" maxLength={2000} />
                  </label>
                  <label>
                    Permissions (comma-separated)
                    <input name="permissions" />
                  </label>
                  <label>
                    <input type="checkbox" name="known" /> Permissions confirmed
                  </label>
                  <button className="primary">Create release</button>
                </form>
              </details>
            )}
            {a.releases.map((r) => (
              <div className="admin-item stack" key={r.id}>
                <h3>
                  v{r.version} ({r.code}) · {r.status}
                </h3>
                {r.notes && <p>{r.notes}</p>}
                {owner && (
                  <form action={mutate} className="flex gap-2 wrap items-end">
                    <Hidden op="update-date" id={r.id} slug={a.slug} />
                    <label>
                      Version update date
                      <input
                        type="date"
                        name="released"
                        defaultValue={r.updateDate?.toISOString().slice(0, 10)}
                      />
                    </label>
                    <button className="secondary">Save date</button>
                  </form>
                )}
                {r.variants.map((v) => (
                  <div className="admin-file stack" key={v.id}>
                    <div>
                      <strong>
                        {v.format} · {v.abi} · {v.size} MB · {v.status}
                      </strong>
                      <p>{v.sourceUrl || (a.demo ? 'Demo file' : 'Scan status · ' + v.scan)}</p>
                      {v.evidence && <small>{v.evidence}</small>}
                    </div>
                    {owner &&
                      v.status === 'DRAFT' &&
                      !v.sourceUrl &&
                      hosting() &&
                      !a.demo &&
                      ['NONE', 'FAILED'].includes(v.scan) && <Upload id={v.id} />}
                    {owner && !a.demo && (
                      <Act
                        slug={a.slug}
                        id={v.id}
                        op={v.status === 'PUBLISHED' ? 'withdraw-file' : 'publish-file'}
                        title={v.status === 'PUBLISHED' ? 'Withdraw file' : 'Publish file'}
                      />
                    )}
                  </div>
                ))}
                {!a.demo && (owner || a.status === 'DRAFT') && (
                  <details>
                    <summary>Add variant</summary>
                    <form className="admin-grid" action={mutate}>
                      <Hidden op="variant" id={r.id} slug={a.slug} />
                      <label>
                        Format
                        <select name="format">
                          <option>APK</option>
                          <option>XAPK</option>
                        </select>
                      </label>
                      <label>
                        Architecture
                        <select name="abi">
                          <option>universal</option>
                          {abis.map((abi) => (
                            <option key={abi}>{abi}</option>
                          ))}
                        </select>
                      </label>
                      <label>
                        Android minimum
                        <select name="api">
                          {Object.entries(android).map(([api, v]) => (
                            <option value={api} key={api}>
                              {v} (API {api})
                            </option>
                          ))}
                        </select>
                      </label>
                      <label>
                        File size (MB)
                        <input type="number" name="size" min="0.01" step="0.01" required />
                      </label>
                      <label className="full">
                        Official publisher or Google Play URL
                        <input
                          type="url"
                          name="sourceUrl"
                          required={!hosting() || !owner}
                          placeholder={'https://play.google.com/store/apps/details?id=' + a.packageId}
                        />
                      </label>
                      {owner && hosting() && (
                        <>
                          <p className="full">
                            For hosted files, leave URL blank and supply both fields below.
                          </p>
                          <label>
                            Permission record
                            <input name="permissionRef" />
                          </label>
                          <label>
                            Trusted signer SHA-256
                            <input name="expectedSigner" />
                          </label>
                        </>
                      )}
                      <button className="primary">Create variant</button>
                    </form>
                  </details>
                )}
              </div>
            ))}
          </section>
        </>
      )}
      {owner && (
        <>
          <section className="panel stack" id="reports">
            <h2>Open reports</h2>
            {!reports.length && <p>No open reports.</p>}
            {reports.map((r) => (
              <article className="stack admin-item" key={r.id}>
                <Link className="green" href={'/admin?app=' + r.appSlug}>
                  {r.appSlug} · {r.reason}
                </Link>
                <p>{r.details}</p>
                <small>{r.email}</small>
                <div className="flex flex-wrap gap-3">
                  <Act slug={r.appSlug} op="withdraw" title="Withdraw listing" />
                  <Act slug={r.appSlug} id={r.id} op="resolve" title="Mark resolved" />
                </div>
              </article>
            ))}
          </section>
          <section className="panel stack" id="audit">
            <h2>Recent activity</h2>
            {events.map((e) => (
              <small key={e.id}>
                {e.at.toISOString()} · {e.actor} · {e.action} · {e.target}
              </small>
            ))}
          </section>
        </>
      )}
    </div>
  )
}
