'use client'
import { android, type Params } from '@/lib/find'
import { useRef } from 'react'
import { SlidersHorizontal, X } from 'lucide-react'
import Link from 'next/link'
export function Filter({
  p,
  route,
  cats,
}: {
  p: Params
  route: string
  cats: { slug: string; name: string }[]
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const isSearch = route === '/search',
    charts = route === '/charts'
  const fields = (
    <>
      {isSearch && (
        <label>
          Search
          <input
            type="search"
            name="q"
            maxLength={100}
            defaultValue={p.q}
            placeholder="Name or package ID"
          />
        </label>
      )}
      {!['/games', '/apps'].includes(route) && (
        <label>
          Type
          <select name="type" defaultValue={p.type}>
            {!charts && <option value="">All</option>}
            <option>Games</option>
            <option>Apps</option>
          </select>
        </label>
      )}
      {!route.startsWith('/category/') && (
        <label>
          Category
          <select name="category" defaultValue={p.category}>
            <option value="">All categories</option>
            {cats.map((c) => (
              <option value={c.slug} key={c.slug}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
      )}
      <label>
        Size
        <select name="size" defaultValue={p.size}>
          <option value="">Any size</option>
          {[25, 50, 100, 500].map((n) => (
            <option key={n} value={n}>
              Under {n} MB
            </option>
          ))}
        </select>
      </label>
      <label>
        Android
        <select name="android" defaultValue={p.android}>
          <option value="">Any version</option>
          {Object.entries(android)
            .reverse()
            .map(([api, n]) => (
              <option key={api} value={api}>
                Android {n}
              </option>
            ))}
        </select>
      </label>
      <label>
        Sort by
        <select name="sort" defaultValue={p.sort}>
          <option value="">{isSearch ? 'Relevance' : 'Featured'}</option>
          <option value="date">Recently updated</option>
          <option value="size">Smallest first</option>
          <option value="name">Name A–Z</option>
        </select>
      </label>
      <button className="primary">Apply</button>
      <Link className="green" onClick={() => ref.current?.close()} href={route}>
        Reset
      </Link>
    </>
  )
  return (
    <>
      <form key={JSON.stringify(p)} action={route} className="filters panel">
        {fields}
      </form>
      <button className="secondary filter-button" onClick={() => ref.current?.showModal()}>
        <SlidersHorizontal size={17} />
        Filter and sort
      </button>
      <dialog ref={ref} className="sheet">
        <div className="between">
          <h2>Filter and sort</h2>
          <button className="control" aria-label="Close filters" onClick={() => ref.current?.close()}>
            <X />
          </button>
        </div>
        <form className="stack" action={route}>
          {fields}
        </form>
      </dialog>
    </>
  )
}
