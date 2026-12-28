import Link from 'next/link'
import { pageMeta } from '@/lib/meta'
export const metadata = pageMeta('File policy and takedowns', '/about')
export default function Page() {
  return (
    <article className="centercol stack panel prose">
      <h1>File policy and takedowns</h1>
      <h2>Where files come from</h2>
      <p>
        We link to approved publisher pages and Google Play. Direct APK downloads require distribution
        permission, a matching publisher signature and recorded file checks. A scan cannot guarantee a
        file is safe.
      </p>
      <h2>Report an issue</h2>
      <p>
        Open the app listing, choose Report a problem, then select the reason. For rights requests,
        include the work, the release, your authority to act and a contact address. Never include
        passwords or private keys. Our admin team can review reports and withdraw the listing.
      </p>
      <h2>Local preferences</h2>
      <p>
        Saved apps, device choices, theme, data saver and recent searches stay on this browser. Reports
        are sent to the catalog administrators.
      </p>
      <Link className="green underline" href="/search">
        Find a listing
      </Link>
    </article>
  )
}
