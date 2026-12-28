'use client'
import type { Item, Card } from '@/lib/catalog'
import { Media, useLocal } from './Browser'
import { Row, Empty } from './Blocks'
import Link from 'next/link'

import { ArrowRight, ChevronLeft, ChevronRight, Star } from 'lucide-react'
import { useState } from 'react'
export function Highlights({
  features: listings,
  picks,
}: {
  features: Pick<Item, 'slug' | 'kind' | 'art' | 'name' | 'tagline'>[]
  picks: Record<string, Card[]>
}) {
  const [index, move] = useState(0),
    [tab, select] = useState('Games')
  const intro = [
    {slug:'games',art:'/art/apex.webp',name:'Android Games',tagline:'Find your next race, puzzle or adventure on Android.',cta:'Explore games'},
    {slug:'apps',art:'/art/farm.webp',name:'Android Apps',tagline:'Browse tools for work, creativity and everyday life.',cta:'Explore apps'},
    {slug:'about',art:'/art/archer.webp',name:'Download sources',tagline:'Learn where APK Fauji gets its files and how to report an issue.',cta:'File policy'},
  ]
  const features = listings.length ? listings : intro
  const a = features[index] || features[0]
  if (!a) return null
  return (
    <div className={listings.length ? "highlights" : "welcome"}>
      <section className="feature" aria-label="Featured apps">
        {a.art && <Media key={a.art} src={a.art} alt="" hero />}
        <div className="feature-text" aria-live="polite">
          <span>
            <Star size={14} fill="currentColor" /> {'kind' in a ? (a.kind === 'Games' ? 'Featured game' : 'Featured app') : 'APK Fauji'}
          </span>
          <h1>{a.name}</h1>
          <p>{a.tagline}</p>
          <Link href={('cta' in a ? '/' : '/app/') + a.slug}>
            {'cta' in a ? a.cta : 'View app'} <ArrowRight size={17} />
          </Link>
        </div>
        {features.length > 1 && (
          <>
            <div className="dots">
              {features.map((f, i) => (
                <button
                  key={f.slug}
                  aria-label={'Show ' + f.name}
                  aria-pressed={index === i}
                  onClick={() => move(i)}
                >
                  <i />
                </button>
              ))}
            </div>
            <div className="slide-arrows">
              <button
                aria-label="Previous feature"
                onClick={() => move((index + features.length - 1) % features.length)}
              >
                <ChevronLeft size={19} />
              </button>
              <button aria-label="Next feature" onClick={() => move((index + 1) % features.length)}>
                <ChevronRight size={19} />
              </button>
            </div>
          </>
        )}
      </section>
      {!!listings.length && <section className="panel chart">
        <div className="between">
          <h2>
            <Link href={'/charts?type=' + tab}>
              Top Charts
              <ChevronRight size={17} />
            </Link>
          </h2>
          <div className="segmented">
            {['Games', 'Apps'].map((t) => (
              <button key={t} aria-pressed={t === tab} onClick={() => select(t)}>
                {t}
              </button>
            ))}
          </div>
        </div>
        <div className="chartrows">
          {picks[tab].map((a, i) => (
            <Row key={a.slug} number={i + 1} compact item={a} />
          ))}
          {!picks[tab].length && <p>New picks coming soon.</p>}
        </div>
      </section>}
    </div>
  )
}
export function Saved({ items }: { items: Card[] }) {
  const [saved, change] = useLocal<Record<string, number>>('saved', {})
  const selected = items.filter((a) => saved[a.slug])
  return selected.length ? (
    <div className="stack">
      {selected.map((a) => (
        <div className="panel between saved-row" key={a.slug}>
          <Row
            item={a}
            extra={
              saved[a.slug] < a.releases[0].code ? (
                <small className="green">Update available · v{a.releases[0].version}</small>
              ) : undefined
            }
          />
          <button
            className="secondary"
            onClick={() => {
              const next = { ...saved }
              delete next[a.slug]
              change(next)
            }}
          >
            Remove
          </button>
        </div>
      ))}
    </div>
  ) : (
    <Empty title="No saved apps yet" body="Choose Save on an app page to keep it on this device." />
  )
}
