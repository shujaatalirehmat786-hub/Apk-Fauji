'use client'
import { useState, useSyncExternalStore } from 'react'
import { editorialTips, searchCopy } from '@/lib/seo'

const subscribe = () => () => {}
export function useFormReady() {
  return useSyncExternalStore(subscribe, () => true, () => false)
}

type Content = { name: string; tagline: string; description: string; slug: string }
export function Snippet({
  title,
  description,
  url,
}: {
  title: string
  description: string
  url: string
}) {
  return (
    <div className="search-sample">
      <small>{url}</small>
      <strong>{title} | APK Fauji</strong>
      <p>{description || 'Add a tagline or search description.'}</p>
    </div>
  )
}
export function SeoFields({
  content,
  base,
  initial,
}: {
  content: Content
  base: string
  initial?: { seoTitle: string | null; seoDescription: string | null }
}) {
  const [seoTitle, setTitle] = useState(initial?.seoTitle || '')
  const [seoDescription, setDescription] = useState(initial?.seoDescription || '')
  const data = { ...content, seoTitle, seoDescription }
  const copy = searchCopy(data)
  const tips = editorialTips(data)
  return (
    <fieldset className="full seo-fields stack" disabled={!useFormReady()}>
      <legend>Search appearance</legend>
      <small>Optional overrides. Search engines may show different text.</small>
      <label>
        SEO title
        <input
          name="seoTitle"
          maxLength={100}
          value={seoTitle}
          onChange={(e) => setTitle(e.target.value)}
          placeholder={(content.name || 'Game name') + ' for Android'}
        />
        <small>{copy.title.length + ' | APK Fauji'.length} characters including the site name</small>
      </label>
      <label>
        Meta description
        <textarea
          rows={2}
          name="seoDescription"
          maxLength={250}
          value={seoDescription}
          onChange={(e) => setDescription(e.target.value)}
          placeholder={content.tagline || 'Summarize the game and what makes it different.'}
        />
        <small>{copy.description.length} characters</small>
      </label>
      <Snippet {...copy} url={base + '/app/' + (content.slug || 'game-name')} />
      {tips.length > 0 && (
        <ul className="copy-tips">
          {tips.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>
      )}
    </fieldset>
  )
}
