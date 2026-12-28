'use client'
import { useRef, useState } from 'react'
import Image from 'next/image'
import { ChevronLeft, ChevronRight, X } from 'lucide-react'
import { Media } from './Browser'

export function Gallery({
  name,
  images,
  captions = [],
}: {
  name: string
  images: string[]
  captions?: string[]
}) {
  const [index, select] = useState(0)
  const modal = useRef<HTMLDialogElement>(null)
  const [visible, show] = useState(false)
  function step(direction: number) {
    select((i) => (i + direction + images.length) % images.length)
  }
  const alt = (i: number) => name + ' · ' + (captions[i] || 'Screenshot ' + (i + 1))
  return (
    <div className="screens">
      {images.map((src, i) => (
        <figure key={src}>
          <div className="screen">
            <Media
              src={src}
              alt={alt(i)}
              onOpen={() => {
                select(i)
                show(true)
                modal.current?.showModal()
              }}
            />
          </div>
          {captions[i] && <figcaption>{captions[i]}</figcaption>}
        </figure>
      ))}
      <dialog
        ref={modal}
        aria-label={name + ' screenshots'}
        className="shot-modal"
        onClose={() => show(false)}
        onClick={(e) => {
          if (e.target === modal.current) modal.current?.close()
        }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowLeft') step(-1)
          if (e.key === 'ArrowRight') step(1)
        }}
      >
        <div className="between">
          <strong aria-live="polite">{captions[index] || name}</strong>
          <button
            type="button"
            className="control"
            aria-label="Close preview"
            onClick={() => modal.current?.close()}
          >
            <X size={19} />
          </button>
        </div>
        <div className="large-shot">
          {visible && <Image unoptimized fill src={images[index]} alt={alt(index)} />}
        </div>
        <div className="between">
          <button
            className="control"
            disabled={images.length === 1}
            aria-label="Previous screenshot"
            onClick={() => step(-1)}
          >
            <ChevronLeft />
          </button>
          <span>
            {index + 1} / {images.length}
          </span>
          <button
            className="control"
            disabled={images.length === 1}
            aria-label="Next screenshot"
            onClick={() => step(1)}
          >
            <ChevronRight />
          </button>
        </div>
      </dialog>
    </div>
  )
}
