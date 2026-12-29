'use client'
import { SeoFields, useFormReady } from './SeoFields'
import Image from 'next/image'
import { ArrowLeft, ArrowRight, ImagePlus, Images, Upload, X } from 'lucide-react'
import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { defaultIcon, formats, maxImageBytes, maxBatchBytes, maxScreens } from '@/lib/image-limits'

type Asset = { src: string; file?: File }
type Shot = Asset & { caption: string }
type Initial = {
  icon: string
  art: string | null
  screens: string[]
  screenLabels: string[]
  revision: string
  seoTitle: string | null
  seoDescription: string | null
  name: string
  tagline: string
  description: string
  slug: string
}
type Slot = 'logo' | 'banner' | 'screens'

function Picker({
  name,
  slot,
  onFiles,
  disabled,
}: {
  name: string
  slot: Slot
  onFiles: (slot: Slot, files: File[]) => void
  disabled: boolean
}) {
  const input = useRef<HTMLInputElement>(null)
  const id = useId()
  const [over, setOver] = useState(false)
  return (
    <div
      className={'pick-zone ' + (over ? 'dragging' : '')}
      onDragOver={(e) => {
        e.preventDefault()
        if (!disabled) setOver(true)
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault()
        setOver(false)
        if (!disabled) onFiles(slot, Array.from(e.dataTransfer.files))
      }}
    >
      <input
        ref={input}
        id={id}
        type="file"
        hidden
        disabled={disabled}
        aria-label={name}
        accept={formats.join(',')}
        multiple={slot === 'screens'}
        onChange={(e) => {
          onFiles(slot, Array.from(e.target.files || []))
          e.target.value = ''
        }}
      />
      <button
        type="button"
        disabled={disabled}
        className={slot === 'screens' ? 'screens-picker' : 'secondary'}
        onClick={() => input.current?.click()}
      >
        {slot === 'screens' ? (
          <>
            <Images size={22} />
            <span>{name}</span>
            <small>Choose multiple images or drop them here</small>
          </>
        ) : (
          <>
            <Upload size={16} />
            {name}
          </>
        )}
      </button>
    </div>
  )
}

export function ListingForm({
  initial,
  children,
  base,
}: {
  initial?: Initial
  children: ReactNode
  base: string
}) {
  const ready = useFormReady()
  const [content, setContent] = useState({
    name: initial?.name ?? '',
    slug: initial?.slug ?? '',
    description: initial?.description ?? '',
    tagline: initial?.tagline ?? '',
  })
  const [logo, setLogo] = useState<Asset | null>(
    initial && initial.icon !== defaultIcon ? { src: initial.icon } : null,
  )
  const [banner, setBanner] = useState<Asset | null>(initial?.art ? { src: initial.art } : null)
  const [shots, setShots] = useState<Shot[]>(
    () => initial?.screens.map((src, i) => ({ src, caption: initial.screenLabels?.[i] ?? '' })) ?? [],
  )
  const [error, showError] = useState(''),
    [saving, setSaving] = useState(false)
  const urls = useRef(new Set<string>())
  const info = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const items = urls.current
    return () => {
      items.forEach((url) => URL.revokeObjectURL(url))
    }
  }, [])
  function release(item: Asset | null) {
    if (item && urls.current.delete(item.src)) URL.revokeObjectURL(item.src)
  }
  function preview(file: File) {
    const src = URL.createObjectURL(file)
    urls.current.add(src)
    return { src, file }
  }
  function setSingle(slot: 'logo' | 'banner', value: Asset | null) {
    release(slot === 'logo' ? logo : banner)
    if (slot === 'logo') setLogo(value)
    else setBanner(value)
    showError('')
  }
  function select(slot: Slot, files: File[]) {
    if (!files.length) return
    if (slot !== 'screens' && files.length !== 1) return showError('Choose one ' + slot + ' at a time.')
    if (slot === 'screens' && files.length + shots.length > maxScreens)
      return showError('Choose up to ' + maxScreens + ' screenshots in total.')
    const invalid = files.find((f) => !formats.includes(f.type) || f.size > maxImageBytes || !f.size)
    if (invalid)
      return showError(invalid.name + ' cannot be added. Choose a JPG, PNG or WebP up to 8 MB.')
    const used = [slot === 'logo' ? null : logo, slot === 'banner' ? null : banner, ...shots].reduce(
      (n, x) => n + (x?.file?.size ?? 0),
      0,
    )
    if (files.reduce((n, x) => n + x.size, used) > maxBatchBytes)
      return showError('Add up to 40 MB of new images per save.')
    showError('')
    if (slot === 'screens')
      setShots([...shots, ...files.map((file) => ({ ...preview(file), caption: '' }))])
    else setSingle(slot, preview(files[0]))
  }
  function move(i: number, by: number) {
    const next = [...shots]
    next.splice(i + by, 0, ...next.splice(i, 1))
    setShots(next)
  }
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (saving) return
    const form = new FormData(e.currentTarget)
    if (initial) form.set('revision', initial.revision)
    if (logo) form.set('logo', logo.file ?? logo.src)
    if (banner) form.set('banner', banner.file ?? banner.src)
    for (const shot of shots) {
      form.append('screens', shot.file ?? shot.src)
      form.append('caption', shot.caption)
    }
    setSaving(true)
    showError('')
    try {
      const result = await fetch('/api/listings', { method: 'POST', body: form })
      const data = await result.json()
      if (result.ok) {
        // Reload even on repeat saves to reset file previews and load the saved revision.
        window.location.replace('/admin?app=' + encodeURIComponent(data.slug) + '&saved=1')
        return
      }
      showError(data.error || 'Unable to save. Try again.')
    } catch {
      showError('Could not save. Check your connection and try again.')
    }
    setSaving(false)
    info.current?.scrollIntoView({ block: 'center' })
  }
  return (
    <form
      onSubmit={save}
      onInput={(e) => {
        const el = e.target as HTMLInputElement
        if (['name', 'tagline', 'description', 'slug'].includes(el.name))
          setContent((c) => ({ ...c, [el.name]: el.value }))
      }}
      encType="multipart/form-data"
      method="post"
      action="/api/listings"
      aria-busy={saving}
      className="admin-grid listing-form"
    >
      {children}
      <SeoFields content={content} initial={initial} base={base} />
      <fieldset className="full listing-media" disabled={saving || !ready}>
        <legend>Listing images</legend>
        <small>JPG, PNG or WebP · 8 MB per file · 40 MB per save</small>
        <div className="media-pair">
          {(['logo', 'banner'] as const).map((slot) => {
            const item = slot === 'logo' ? logo : banner
            return (
              <div key={slot} className="single-media">
                <div className={'single-preview ' + slot}>
                  {item ? (
                    <Image
                      fill
                      unoptimized
                      src={item.src}
                      alt={slot === 'logo' ? 'Logo preview' : 'Banner preview'}
                    />
                  ) : (
                    <ImagePlus size={25} strokeWidth={1.6} />
                  )}
                </div>
                <div className="media-copy">
                  <strong>{slot === 'logo' ? 'App or game logo' : 'Featured banner'}</strong>
                  <small>
                    {slot === 'logo' ? 'Square artwork works best.' : 'Optional · Wide landscape image.'}
                  </small>
                  <div className="pick-actions">
                    <Picker
                      name={(item ? 'Replace ' : 'Upload ') + slot}
                      slot={slot}
                      onFiles={select}
                      disabled={saving}
                    />
                    {item && (
                      <button
                        type="button"
                        className="control"
                        aria-label={'Remove ' + slot}
                        onClick={() => setSingle(slot, null)}
                      >
                        <X size={17} />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )
          })}
        </div>
        <div className="between">
          <strong>Screenshots</strong>
          <small aria-live="polite">
            {shots.length} / {maxScreens}
          </small>
        </div>
        <small>Add screens such as Home, Dashboard or Customer support. Captions are optional.</small>
        {shots.length > 0 && (
          <div className="shot-grid">
            {shots.map((shot, i) => (
              <div key={shot.src} className="shot-editor">
                <div className="shot-image">
                  <Image fill unoptimized src={shot.src} alt={'Screenshot ' + (i + 1) + ' preview'} />
                </div>
                <div className="shot-actions">
                  <button
                    type="button"
                    className="control"
                    aria-label={'Move screenshot ' + (i + 1) + ' earlier'}
                    disabled={i === 0}
                    onClick={() => move(i, -1)}
                  >
                    <ArrowLeft size={16} />
                  </button>
                  <button
                    type="button"
                    className="control"
                    aria-label={'Move screenshot ' + (i + 1) + ' later'}
                    disabled={i === shots.length - 1}
                    onClick={() => move(i, 1)}
                  >
                    <ArrowRight size={16} />
                  </button>
                  <button
                    type="button"
                    className="control"
                    aria-label={'Remove screenshot ' + (i + 1)}
                    onClick={() => {
                      release(shot)
                      setShots(shots.filter((_, j) => i !== j))
                      showError('')
                    }}
                  >
                    <X size={16} />
                  </button>
                </div>
                <label>
                  <span className="sr-only">Caption for screenshot {i + 1}</span>
                  <input
                    maxLength={80}
                    value={shot.caption}
                    placeholder="Add caption"
                    onChange={(e) =>
                      setShots(shots.map((s, j) => (i === j ? { ...s, caption: e.target.value } : s)))
                    }
                  />
                </label>
              </div>
            ))}
          </div>
        )}
        {shots.length < maxScreens && (
          <Picker
            slot="screens"
            name={shots.length ? 'Add more screenshots' : 'Upload screenshots'}
            onFiles={select}
            disabled={saving}
          />
        )}
        <div ref={info}>
          {error && (
            <p className="notice warning" role="alert">
              {error}
            </p>
          )}
        </div>
      </fieldset>
      <button disabled={saving || !ready} className="primary">
        {saving ? 'Saving…' : initial ? 'Save listing' : 'Create draft'}
      </button>
    </form>
  )
}
