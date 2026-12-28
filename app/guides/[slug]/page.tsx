import { Crumbs } from '@/components/Blocks'
import { guides } from '@/lib/catalog'
import { pageMeta } from '@/lib/meta'
import { notFound } from 'next/navigation'
import Link from 'next/link'
type Props = { params: Promise<{ slug: string }> }
async function article({ params }: Props) {
  const { slug } = await params
  return (await guides()).find((a) => a.slug === slug) ?? notFound()
}
export async function generateMetadata(props: Props) {
  const a = await article(props)
  return pageMeta(a.title, '/guides/' + a.slug, a.intro)
}
export default async function Page(props: Props) {
  const a = await article(props)
  return (
    <article className="centercol stack">
      <Crumbs parts={[['Guides', '/guides'], [a.topic]]} />
      <div className="panel prose stack">
        <span className="green">{a.topic}</span>
        <h1>{a.title}</h1>
        <strong>{a.intro}</strong>
        {a.body.split('\n\n').map((s) => (
          <p key={s}>{s}</p>
        ))}
        <Link href="/guides" className="green underline">
          All guides
        </Link>
      </div>
    </article>
  )
}
