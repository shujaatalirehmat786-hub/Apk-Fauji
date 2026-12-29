'use client'
import { useState } from 'react'
import { articleCharacterLimit, articleWordLimit, countWords } from '@/lib/article'
import { Description } from './Description'
import { currencies } from '@/lib/details'

type Options = {
  price: string | null
  currency: string | null
  firstRelease: string
  videoId: string | null
  tags: string[]
  ratingsEnabled: boolean
  trackClicks: boolean
}
export function ListingOptions({ initial, hosting }: { initial?: Options; hosting: boolean }) {
  const [pricing, setPricing] = useState(
    initial?.price == null ? '' : Number(initial.price) === 0 ? 'free' : 'paid',
  )
  const [source, setSource] = useState('')
  return (
    <>
      <details
        className="full listing-options"
        open={
          !!initial &&
          !!(
            initial.price ||
            initial.videoId ||
            initial.tags.length ||
            initial.firstRelease ||
            initial.ratingsEnabled ||
            initial.trackClicks
          )
        }
      >
        <summary>More details · Optional</summary>
        <div className="admin-grid">
          <label>
            First released
            <input type="date" name="firstRelease" defaultValue={initial?.firstRelease} />
          </label>
          <label>
            Pricing
            <select value={pricing} onChange={(e) => setPricing(e.target.value)}>
              <option value="">Hide price</option>
              <option value="free">Free</option>
              <option value="paid">Paid</option>
            </select>
          </label>
          {pricing === 'free' && <input type="hidden" name="price" value="0" />}
          {pricing === 'paid' && (
            <>
              <label>
                Price
                <input
                  type="number"
                  name="price"
                  min="0.01"
                  step="0.01"
                  max="9999999.99"
                  required
                  defaultValue={Number(initial?.price) > 0 ? (initial?.price ?? '') : ''}
                />
              </label>
              <label>
                Currency
                <select name="currency" defaultValue={initial?.currency || 'USD'}>
                  {currencies.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </label>
            </>
          )}
          <label>
            Tags
            <input
              name="tags"
              placeholder="offline, racing, multiplayer"
              defaultValue={initial?.tags.join(', ')}
              maxLength={320}
            />
            <small>Up to 10, separated by commas</small>
          </label>
          <label>
            Gameplay video
            <input
              name="videoUrl"
              type="url"
              placeholder="https://www.youtube.com/watch?v=…"
              defaultValue={initial?.videoId ? 'https://www.youtube.com/watch?v=' + initial.videoId : ''}
            />
          </label>
          <label className="option-check">
            <input name="ratingsEnabled" type="checkbox" defaultChecked={initial?.ratingsEnabled} />
            Allow visitor ratings
          </label>
          <label className="option-check">
            <input name="trackClicks" type="checkbox" defaultChecked={initial?.trackClicks} />
            Count download button clicks
          </label>
        </div>
      </details>
      {!initial && (
        <details className="full listing-options">
          <summary>Download source · Optional</summary>
          <div className="admin-grid">
            <label className="full">
              Download option
              <select name="downloadChoice" value={source} onChange={(e) => setSource(e.target.value)}>
                <option value="">Add later</option>
                <option value="link">Google Play or publisher link</option>
                {hosting && <option value="apk">Hosted APK after saving</option>}
              </select>
            </label>
            {source === 'link' ? (
              <>
                <label className="full">
                  Official URL
                  <input
                    name="sourceUrl"
                    type="url"
                    required
                    placeholder="https://play.google.com/store/apps/details?id=…"
                  />
                </label>
                <label>
                  Version
                  <input name="version" required placeholder="1.0" />
                </label>
                <label>
                  Version code
                  <input type="number" name="code" min={1} required />
                </label>
                <label>
                  Size (MB)
                  <input type="number" name="sizeMB" min="0.01" step="0.01" required />
                </label>
                <label>
                  Minimum Android API
                  <input name="minApi" type="number" min={1} max={100} placeholder="Optional" />
                </label>
                <label>
                  Version update date
                  <input type="date" name="released" />
                </label>
                <label className="full">
                  Release notes
                  <textarea name="notes" maxLength={2000} />
                </label>
              </>
            ) : (
              <small className="full">
                Save a draft first. Add a release and approved source before publishing.
              </small>
            )}
          </div>
        </details>
      )}
    </>
  )
}
export function DescriptionEditor({ value }: { value?: string }) {
  const [text, setText] = useState(value || '')
  const [input, setInput] = useState<HTMLTextAreaElement | null>(null)
  const words = countWords(text)
  const [preview, setPreview] = useState(false)
  const excess = Math.max(0, words - articleWordLimit)
  const error = excess
    ? 'Remove ' + excess + (excess === 1 ? ' word' : ' words') + ' before saving.'
    : ''
  function format(type: string) {
    if (!input) return
    const { selectionStart: start, selectionEnd: end } = input
    const selected = text.slice(start, end) || 'Text'
    const insert =
      type === 'Bold'
        ? '**' + selected + '**'
        : selected
            .split('\n')
            .map((line) => (type === 'Heading' ? '## ' : '- ') + line)
            .join('\n')
    const next = text.slice(0, start) + insert + text.slice(end)
    if (next.length > articleCharacterLimit) return
    input.setRangeText(insert, start, end, 'select')
    input.dispatchEvent(new Event('input', { bubbles: true }))
    setText(next)
    input.focus()
  }
  return (
    <div className="full stack">
      <div className="between wrap">
        <label htmlFor="listing-description">Description</label>
        <small id="article-count" className={excess ? 'article-error' : ''}>
          {words.toLocaleString('en-US')} / {articleWordLimit.toLocaleString('en-US')} words
        </small>
      </div>
      <small>
        Write a short overview or a 500–2,000 word guide. Include original tips, setup steps and device
        requirements.
      </small>
      <div className="flex gap-2 wrap">
        {['Heading', 'Bold', 'List'].map((t) => (
          <button type="button" className="secondary" key={t} onClick={() => format(t)}>
            {t}
          </button>
        ))}
      </div>
      <textarea
        id="listing-description"
        ref={setInput}
        name="description"
        minLength={10}
        rows={16}
        aria-describedby="article-count article-help"
        aria-invalid={!!excess}
        maxLength={articleCharacterLimit}
        required
        value={text}
        onChange={(e) => {
          e.target.setCustomValidity(
            countWords(e.target.value) > articleWordLimit ? 'Limit your article to 2,000 words.' : '',
          )
          setText(e.target.value)
        }}
      />
      {error && (
        <p className="article-error" role="alert">
          {error}
        </p>
      )}
      <small id="article-help">
        Select text to format. Start headings and list items on separate lines.
      </small>
      <details className="article-preview" onToggle={(e) => setPreview(e.currentTarget.open)}>
        <summary>Preview article</summary>
        {preview && <Description text={text} />}
      </details>
    </div>
  )
}
