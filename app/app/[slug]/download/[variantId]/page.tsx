import QRCode from 'qrcode'
import Image from 'next/image'
import { notFound } from 'next/navigation'
import Link from 'next/link'
import { ShieldCheck, Info, ArrowUpRight, Download } from 'lucide-react'
import { db, base, demo } from '@/lib/db'
import { destination } from '@/lib/policy'
import { listing } from '@/lib/catalog'
import { megabytes, shortDate, requirement } from '@/lib/find'
import { Icon } from '@/components/Browser'
import { PhoneCheck } from '@/components/Versions'
import { Crumbs } from '@/components/Blocks'
import { pageMeta } from '@/lib/meta'
type Props = { params: Promise<{ slug: string; variantId: string }> }
export async function generateMetadata({ params }: Props) {
  const { slug, variantId } = await params
  return pageMeta('Review download', '/app/' + slug + '/download/' + variantId, undefined, true)
}
export default async function FilePage({ params }: Props) {
  const { slug, variantId } = await params
  const a = (await listing(slug)) ?? notFound()
  const r = a.releases.find((b) => b.variants.some((v) => v.id === variantId)) ?? notFound(),
    v = r.variants.find((v) => v.id === variantId) ?? notFound()
  const raw = await db.variant.findUnique({
    where: { id: v.id },
    include: { release: { include: { app: { include: { publisher: true } } } } },
  })
  if (
    !raw ||
    raw.status !== 'PUBLISHED' ||
    raw.release.status !== 'PUBLISHED' ||
    raw.release.app.status !== 'PUBLISHED'
  )
    notFound()
  const dest = destination(raw, demo),
    host = dest?.external ? new URL(dest.external).hostname : ''
  const detail = '/app/' + a.slug,
    qr = await QRCode.toDataURL(base + detail, { margin: 2, width: 180 })
  const facts = [
    ['Publisher', a.publisher.name],
    ['Package ID', a.packageId],
    ['Version', r.version + ' (' + r.code + ')'],
    ['Architecture', v.abi],
    ['Minimum version', requirement(v.minApi)],
    ['File size', megabytes(v.size)],
    ['Source', host || (dest?.key ? 'APK Fauji' : 'No approved source')],
    ['SHA-256', v.sha256 || 'Unavailable'],
    ['Signer', v.signer ? 'Matched · ' + v.signer : 'Unverified'],
    [
      'Malware scan',
      v.scan === 'PASSED' && v.checkedAt
        ? 'No detections · ' + shortDate(v.checkedAt)
        : 'No result available',
    ],
  ]
  return (
    <div className="stack">
      <Crumbs parts={[[a.name, detail], ['Versions', detail + '/versions'], ['Review file']]} />
      <div className="columns">
        <section className="panel stack">
          <div className="flex gap-4 items-center">
            <Icon src={a.icon} size={72} eager />
            <div>
              <h1>{a.name}</h1>
              <p>
                v{r.version} · {v.format} · {v.abi}
              </p>
            </div>
          </div>
          {v.format === 'XAPK' && (
            <p>
              This is a bundle with additional components. Use the publisher’s installation instructions.
            </p>
          )}
          {dest ? (
            <form method="POST" action={'/api/get/' + v.id} className="main-action">
              <button className="primary">
                {host ? (
                  <>
                    {host === 'play.google.com' ? 'Get on Google Play' : 'Visit ' + host}
                    <ArrowUpRight size={18} />
                  </>
                ) : (
                  <>
                    <Download size={18} />
                    Download APK · {megabytes(v.size)}
                  </>
                )}
              </button>
            </form>
          ) : (
            <div className="notice warning">
              <strong>
                <Info size={19} />
                Download unavailable
              </strong>
              <span>
                {a.demo
                  ? 'This is a fictional demo listing. No approved APK or publisher link is available.'
                  : 'This file does not currently have an approved download source.'}
              </span>
            </div>
          )}
          <h2>File details</h2>
          <dl className="facts">
            {facts.map(([k, x]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{x}</dd>
              </div>
            ))}
          </dl>
          <small className="flex gap-2">
            <ShieldCheck size={17} />
            File checks cannot guarantee safety. Confirm the source before installing.
          </small>
          <Link href={detail + '/versions'} className="green">
            Browse other versions →
          </Link>
        </section>
        <aside className="stack">
          <PhoneCheck build={r} focusFile={v} />
          <section className="panel qr">
            <Image src={qr} width={125} height={125} alt="QR code for app details" unoptimized />
            <h3>Open app details</h3>
            <small>
              {base.includes('127.0.0.1') || base.includes('localhost')
                ? 'Local preview link. Available on this computer only.'
                : 'Scan with your phone to open this listing.'}
            </small>
          </section>
        </aside>
      </div>
    </div>
  )
}
