import { notFound } from 'next/navigation'
import { listing } from '@/lib/catalog'
import { pageMeta } from '@/lib/meta'
import { Crumbs } from '@/components/Blocks'
import { Selector, Comparison } from '@/components/Versions'
type Props = { params: Promise<{ slug: string }>; searchParams: Promise<{ from?: string; to?: string }> }
export async function generateMetadata({ params, searchParams }: Props) {
  const { slug } = await params
  const a = await listing(slug)
  return pageMeta(
    (a?.name || 'App') + ' versions',
    '/app/' + slug + '/versions',
    undefined,
    !!Object.keys(await searchParams).length,
  )
}
export default async function Versions({ params, searchParams }: Props) {
  const a = (await listing((await params).slug)) ?? notFound()
  const { from, to } = await searchParams
  return (
    <div className="stack">
      <Crumbs parts={[[a.name, '/app/' + a.slug], ['Versions']]} />
      <h1>{a.name} versions</h1>
      <Selector app={a} />
      <Comparison app={a} from={from} to={to} />
    </div>
  )
}
