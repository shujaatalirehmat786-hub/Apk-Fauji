'use client'
import { useState } from 'react'
import { Flag } from 'lucide-react'
export function Report({ slug }: { slug: string }) {
  const [message, set] = useState(''),
    [pending, start] = useState(false)
  return (
    <details className="panel report">
      <summary>
        <Flag size={17} /> Report a problem
      </summary>
      <form
        className="stack mt-5"
        onSubmit={async (e) => {
          e.preventDefault()
          const form = e.currentTarget
          start(true)
          try {
            const result = await fetch('/api/report', { method: 'POST', body: new FormData(form) })
            set(
              result.ok
                ? 'Report received for review.'
                : result.status === 429
                  ? 'Too many requests. Try again later.'
                  : 'Check your details and try again.',
            )
            if (result.ok) form.reset()
          } catch {
            set('Could not send. Please check your connection.')
          } finally {
            start(false)
          }
        }}
      >
        <input type="hidden" name="slug" value={slug} />
        <label>
          Reason
          <select name="reason">
            <option>Broken link</option>
            <option>Incorrect information</option>
            <option>Security concern</option>
            <option>Rights or takedown request</option>
          </select>
        </label>
        <label>
          Details
          <textarea
            name="details"
            minLength={10}
            maxLength={2000}
            required
            placeholder="Include the affected version and at least ten characters."
          />
        </label>
        <label>
          Contact email (optional)
          <input type="email" name="email" maxLength={200} />
        </label>
        <button disabled={pending} className="primary self-start">
          {pending ? 'Sending…' : 'Send report'}
        </button>
        <span role="status">{message}</span>
      </form>
    </details>
  )
}
