import Link from 'next/link'
import {
  ChevronRight,
  ArrowRight,
  ArrowDownToLine,
  BookOpen,
  Compass,
  Feather,
  Layers,
  FileQuestion,
} from 'lucide-react'
import type { Item, Card } from '@/lib/catalog'
import { megabytes } from '@/lib/find'
import { Icon } from './Browser'
export function Heading({ title, href, icon }: { title: string; href: string; icon?: React.ReactNode }) {
  return (
    <div className="between heading">
      <h2>
        <Link href={href}>
          {icon}
          {title}
        </Link>
      </h2>
      <Link href={href} className="all">
        View all <ChevronRight size={17} />
      </Link>
    </div>
  )
}
export function Crumbs({ parts }: { parts: string[][] }) {
  return (
    <nav className="crumbs" aria-label="Breadcrumb">
      <Link href="/">Home</Link>
      {parts.map(([n, h], i) => (
        <span key={i}>
          <ChevronRight size={14} />
          {h ? <Link href={h}>{n}</Link> : n}
        </span>
      ))}
    </nav>
  )
}
export function Tile({ item: a }: { item: Item }) {
  return (
    <Link className="tile" href={'/app/' + a.slug}>
      <Icon src={a.icon} size={112} />
      <strong>{a.name}</strong>
      <small>
        {a.category.name} · {megabytes(a.releases[0].variants[0].size)}
      </small>
    </Link>
  )
}
export function Row({
  item: a,
  number,
  compact = false,
  extra,
}: {
  item: Card
  number?: number
  compact?: boolean
  extra?: React.ReactNode
}) {
  const r = a.releases[0],
    v = r.variants[0],
    path = '/app/' + a.slug
  return (
    <div className={'listing ' + (compact ? 'compact' : '')}>
      <Link href={path} className="rowlink">
        {number && <span className="rank">{number}</span>}
        <Icon src={a.icon} size={compact ? 37 : 55} />
        <div className="min-w-0">
          <strong>{a.name}</strong>
          <small>
            {a.category.name}
            {!compact && ' · ' + megabytes(v.size)}
          </small>
          {extra}
        </div>
      </Link>
      {compact && <small className="chartsize">{megabytes(v.size)}</small>}
      <Link
        href={path + (r.variants.length === 1 ? '/download/' + v.id : '/versions')}
        aria-label={'Download options for ' + a.name}
        className="download-link"
      >
        <ArrowDownToLine size={compact ? 17 : 19} />
      </Link>
    </div>
  )
}
export function Guides({
  articles,
}: {
  articles: { slug: string; title: string; topic: string; intro: string }[]
}) {
  return (
    <div className="thirds">
      {articles.map((a, i) => {
        const Graphic = [BookOpen, Layers, Feather][i % 3]
        return (
          <Link key={a.slug} className="panel storycard" href={'/guides/' + a.slug}>
            <span className="green inline-flex items-center gap-2">
              <Graphic size={19} />
              {a.topic}
            </span>
            <h3>{a.title}</h3>
            <p>{a.intro}</p>
            <ArrowRight className="green mt-auto" size={19} />
          </Link>
        )
      })}
    </div>
  )
}
export function Empty({
  title,
  body,
  href = '/apps',
  label = 'Browse apps',
}: {
  title: string
  body: string
  href?: string
  label?: string
}) {
  return (
    <div className="panel empty stack">
      <FileQuestion size={36} />
      <h2>{title}</h2>
      <p>{body}</p>
      <Link className="primary" href={href}>
        {label}
        <ArrowRight size={16} />
      </Link>
    </div>
  )
}
export function Sets({ items }: { items: Item[] }) {
  const lists = Array.from(new Map(items.flatMap((a) => a.collections).map((c) => [c.slug, c])).values())
  return (
    <div className="thirds">
      {lists.map((c, i) => (
        <Link className={'panel listcard color' + (i % 3)} href={'/collections/' + c.slug} key={c.slug}>
          <span className="flex gap-2">
            {items
              .filter((a) => a.collections.some((x) => x.slug === c.slug))
              .slice(0, 3)
              .map((a) => (
                <Icon key={a.slug} src={a.icon} size={42} />
              ))}
          </span>
          <h3>
            {c.title} <ArrowRight size={18} />
          </h3>
          <p>{c.description}</p>
        </Link>
      ))}
    </div>
  )
}
export function CategoryLinks({ items }: { items: { slug: string; name: string }[] }) {
  return (
    <div className="chips">
      {items.map((c) => (
        <Link className="secondary" key={c.slug} href={'/category/' + c.slug}>
          <Compass size={16} />
          {c.name}
        </Link>
      ))}
    </div>
  )
}
