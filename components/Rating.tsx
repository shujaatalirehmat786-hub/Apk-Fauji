'use client'
import { useState } from 'react'
import { Star } from 'lucide-react'
export function Rating({
  slug,
  average,
  count,
}: {
  slug: string
  average: number | null
  count: number
}) {
  const [result, setResult] = useState({ average, count })
  const [selected, setSelected] = useState(0)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  async function rate(stars: number) {
    setBusy(true)
    try {
      const res = await fetch('/api/rating', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ slug, stars }),
      })
      if (!res.ok) throw Error()
      setResult(await res.json())
      setSelected(stars)
      setMessage('Rating saved. Choose another star to update it.')
    } catch {
      setMessage('Could not save rating. Try again later.')
    } finally {
      setBusy(false)
    }
  }
  return (
    <section className="panel stack">
      <h2>Rate this listing</h2>
      <p>
        {result.count
          ? result.average?.toFixed(1) +
            ' / 5 · ' +
            result.count +
            (result.count === 1 ? ' vote' : ' votes')
          : 'Be the first to rate'}
      </p>
      <div className="flex gap-1">
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            className="control"
            aria-label={n + (n === 1 ? ' star' : ' stars')}
            aria-pressed={selected === n}
            disabled={busy}
            onClick={() => rate(n)}
          >
            <Star size={20} fill={selected >= n ? 'currentColor' : 'none'} />
          </button>
        ))}
      </div>
      <small role="status">{message}</small>
    </section>
  )
}
