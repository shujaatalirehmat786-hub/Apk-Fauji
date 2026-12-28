'use client'
import { useEffect, useRef, useState, useSyncExternalStore, createContext, useContext } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { usePathname, useRouter } from 'next/navigation'
import {
  ArrowUpRight,
  Bookmark,
  Check,
  ChevronDown,
  Clock,
  Gamepad2,
  Grid2X2,
  Home,
  Leaf,
  Moon,
  Search,
  Sun,
  Trophy,
  X,
  BookOpen,
  ImageIcon,
} from 'lucide-react'
import type { Item } from '@/lib/catalog'

function subscribe(fn: () => void) {
  window.addEventListener('storage', fn)
  window.addEventListener('fauji', fn)
  return () => {
    window.removeEventListener('storage', fn)
    window.removeEventListener('fauji', fn)
  }
}
const fallback = new Map<string, string>()
export function useLocal<T>(key: string, initial: T) {
  const name = 'fauji.' + key
  const value = useSyncExternalStore(
    subscribe,
    () => {
      try {
        return localStorage.getItem(name)
      } catch {
        return fallback.get(name) ?? null
      }
    },
    () => null,
  )
  function update(data: T) {
    try {
      localStorage.setItem(name, JSON.stringify(data))
    } catch {
      fallback.set(name, JSON.stringify(data))
    }
    window.dispatchEvent(new Event('fauji'))
  }
  let data = initial
  try {
    if (value) data = JSON.parse(value)
  } catch {}
  return [data, update] as const
}
export function Icon({
  src,
  size = 64,
  eager = false,
}: {
  src: string
  size?: number
  eager?: boolean
}) {
  const [bad, setBad] = useState(false)
  return bad || !src ? (
    <span className="icon fallback" style={{ width: size, height: size }}>
      <Grid2X2 />
    </span>
  ) : (
    <Image
      className="icon"
      alt=""
      src={src}
      width={size}
      height={size}
      loading={eager ? 'eager' : 'lazy'}
      unoptimized
      onError={() => setBad(true)}
    />
  )
}
const Data = createContext(false)
export function Media({
  src,
  alt,
  hero = false,
  onOpen,
}: {
  src: string
  alt: string
  hero?: boolean
  onOpen?: () => void
}) {
  const saver = useContext(Data)
  const [loaded, set] = useState(false),
    [bad, error] = useState(false)
  if (bad)
    return (
      <span className="missing">
        <ImageIcon /> Image unavailable
      </span>
    )
  if (saver && !loaded)
    return (
      <button className="loadmedia" onClick={() => set(true)}>
        <ImageIcon size={17} />
        {hero ? 'Load artwork' : 'Load preview'}
      </button>
    )
  const image = (
    <Image
      src={src}
      alt={alt}
      fill
      unoptimized
      loading="eager"
      fetchPriority={hero ? 'high' : 'auto'}
      onError={() => error(true)}
    />
  )
  return onOpen ? (
    <button type="button" className="open-shot" aria-label={'Enlarge ' + alt} onClick={onOpen}>
      {image}
    </button>
  ) : (
    image
  )
}
export function Brand() {
  return (
    <Link href="/" className="brand" aria-label="APK Fauji home">
      <svg width="34" height="34" viewBox="0 0 40 40" aria-hidden="true">
        <rect width="40" height="40" rx="11" fill="#00805c" />
        <path fill="white" d="M10 8h22l-3 6H17v4h10l-3 6h-7v4h4l-8 7-8-7h5Z" />
      </svg>
      <span>
        APK<span>Fauji</span>
      </span>
    </Link>
  )
}

type Suggest = { slug: string; name: string; icon: string; subtitle: string }
export function SearchBar() {
  const router = useRouter()
  const [term, change] = useState(''),
    [open, show] = useState(false),
    [options, set] = useState<Suggest[]>([]),
    [index, active] = useState(-1)
  const [recent, remember] = useLocal<string[]>('history', [])
  const ref = useRef<HTMLInputElement>(null)
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (
        e.key === '/' &&
        !['INPUT', 'TEXTAREA', 'SELECT'].includes((e.target as HTMLElement)?.tagName)
      ) {
        e.preventDefault()
        ref.current?.focus()
      }
    }
    document.addEventListener('keydown', handler)
    return () => document.removeEventListener('keydown', handler)
  }, [])
  useEffect(() => {
    if (!term.trim() || !open) return
    const controller = new AbortController()
    const timer = setTimeout(async () => {
      try {
        const r = await fetch('/api/suggest?q=' + encodeURIComponent(term), {
          signal: controller.signal,
        })
        if (r.ok) set(await r.json())
      } catch {
        if (!controller.signal.aborted) set([])
      }
    }, 160)
    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [term, open])
  const entries = term.trim()
    ? options
    : recent.map((name) => ({ name, slug: '', icon: '', subtitle: '' }))
  const expanded = open && !!(entries.length || term.trim())
  function go(o?: Suggest) {
    const q = (o?.name ?? term).trim()
    if (q) remember([q, ...recent.filter((x) => x !== q)].slice(0, 5))
    show(false)
    ref.current?.blur()
    active(-1)
    change('')
    router.push(o?.slug ? '/app/' + o.slug : '/search?q=' + encodeURIComponent(q))
  }
  return (
    <form
      action="/search"
      className="lookup"
      role="search"
      onSubmit={(e) => {
        e.preventDefault()
        go(entries[index])
      }}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) show(false)
      }}
    >
      <button aria-label="Search">
        <Search size={19} />
      </button>
      <input
        ref={ref}
        name="q"
        placeholder="Search apps and games"
        aria-label="Search apps and games"
        role="combobox"
        aria-controls="suggestions"
        aria-expanded={expanded}
        aria-autocomplete="list"
        aria-activedescendant={index >= 0 ? 'choice' + index : undefined}
        value={term}
        autoComplete="off"
        maxLength={100}
        onFocus={() => show(true)}
        onChange={(e) => {
          change(e.target.value)
          show(true)
          active(-1)
          set([])
        }}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            show(false)
            active(-1)
          }
          if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault()
            show(true)
            if (entries.length)
              active(
                (index + (e.key === 'ArrowDown' ? 1 : index < 0 ? 0 : -1) + entries.length) %
                  entries.length,
              )
          }
        }}
      />
      {term ? (
        <button
          type="button"
          aria-label="Clear search"
          onClick={() => {
            change('')
            active(-1)
            ref.current?.focus()
          }}
        >
          <X size={16} />
        </button>
      ) : (
        <kbd>/</kbd>
      )}
      {expanded && (
        <div className="suggestions">
          {!term.trim() && (
            <div className="between">
              <small>Recent searches</small>
              <button type="button" onClick={() => remember([])}>
                Clear
              </button>
            </div>
          )}
          <div role="listbox" id="suggestions" aria-label="Suggestions">
            {entries.map((o, i) => (
              <button
                type="button"
                role="option"
                id={'choice' + i}
                aria-selected={index === i}
                key={o.slug || o.name}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => go(o)}
              >
                {o.icon ? <Icon src={o.icon} size={38} /> : <Clock size={17} />}
                <span>
                  {o.name}
                  {o.subtitle && <small>{o.subtitle}</small>}
                </span>
                <ArrowUpRight size={16} />
              </button>
            ))}
          </div>
          {term.trim() && (
            <button type="submit" onClick={() => active(-1)}>
              <Search size={17} />
              Search for “{term}”
            </button>
          )}
        </div>
      )}
    </form>
  )
}
type Menu = { name: string; slug: string }[]
const tabs = [
  ['/', 'Home', Home],
  ['/games', 'Games', Gamepad2],
  ['/apps', 'Apps', Grid2X2],
  ['/charts', 'Charts', Trophy],
  ['/saved', 'Saved', Bookmark],
] as const
export function Shell({
  children,
  menus,
  demo,
  initialSaver,
  initialTheme,
}: {
  children: React.ReactNode
  menus: Record<string, Menu>
  demo: boolean
  initialSaver: boolean
  initialTheme: string
}) {
  const path = usePathname()
  const [menu, toggleMenu] = useState(''),
    [theme, mode] = useState(initialTheme),
    [saver, save] = useState(initialSaver)
  const header = useRef<HTMLElement>(null),
    opener = useRef<HTMLButtonElement | null>(null)
  useEffect(() => {
    const click = (e: Event) => {
      if (!header.current?.contains(e.target as Node)) toggleMenu('')
    }
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && menu) {
        toggleMenu('')
        opener.current?.focus()
      }
    }
    const close = () => toggleMenu('')
    window.addEventListener('pointerdown', click)
    window.addEventListener('focusin', click)
    window.addEventListener('keydown', key)
    window.addEventListener('resize', close)
    return () => {
      window.removeEventListener('pointerdown', click)
      window.removeEventListener('focusin', click)
      window.removeEventListener('keydown', key)
      window.removeEventListener('resize', close)
    }
  }, [menu])
  function toggleTheme() {
    const dark = theme ? theme === 'dark' : matchMedia('(prefers-color-scheme:dark)').matches
    const next = dark ? 'light' : 'dark'
    mode(next)
    document.documentElement.dataset.theme = next
    document.cookie = 'theme=' + next + '; path=/; Max-Age=31536000; SameSite=Lax'
  }
  const isDetail = path.startsWith('/app/')
  return (
    <Data.Provider value={saver}>
      <a href="#main" className="skip">
        Skip to content
      </a>
      <header
        ref={header}
        className="site"
        onClick={(e) => {
          if ((e.target as Element).closest('a')) toggleMenu('')
        }}
      >
        <div className="container bar">
          <div className="brand-lockup">
            <Brand />
            {demo && (
              <span title="Fictional catalog, no real APK files" className="demo">
                Demo
              </span>
            )}
          </div>
          <nav className="wide" aria-label="Main">
            {['Games', 'Apps'].map((label) => (
              <div key={label}>
                <button
                  className={path === '/' + label.toLowerCase() ? 'selected' : ''}
                  aria-expanded={menu === label}
                  onClick={(e) => {
                    opener.current = e.currentTarget
                    toggleMenu(label === menu ? '' : label)
                  }}
                >
                  {label}
                  <ChevronDown size={15} />
                </button>
                {menu === label && (
                  <div className="mega">
                    <div className="container">
                      <Link className="green" href={'/' + label.toLowerCase()}>
                        All {label} <ArrowUpRight size={16} />
                      </Link>
                      {menus[label].map((c) => (
                        <Link key={c.slug} href={'/category/' + c.slug}>
                          {c.name}
                        </Link>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ))}
            <Link href="/charts">Charts</Link>
            <Link href="/guides">Guides</Link>
          </nav>
          <div className="lookup-wrap" onFocus={() => toggleMenu('')}>
            <SearchBar key={path} />
          </div>
          <div className="tools">
            <Link href="/saved" className="saved">
              <Bookmark size={19} />
              Saved
            </Link>
            <Link className="phone-guide" href="/guides" aria-label="Guides">
              <BookOpen size={19} />
            </Link>
            <button
              aria-label="Data saver"
              title={'Data saver ' + (saver ? 'on' : 'off')}
              className="control"
              aria-pressed={saver}
              onClick={() => {
                save(!saver)
                document.cookie =
                  'saver=' + (saver ? '0' : '1') + '; path=/; Max-Age=31536000; SameSite=Lax'
              }}
            >
              <Leaf size={18} />
            </button>
            <button
              className="control"
              title="Toggle theme"
              aria-label="Toggle theme"
              onClick={toggleTheme}
            >
              <Moon className="moon" size={19} />
              <Sun className="sun" size={19} />
            </button>
          </div>
        </div>
      </header>
      {menu && <div className="veil" aria-hidden="true" />}
      <main id="main" className="container">
        {children}
      </main>
      <footer>
        <div className="container between">
          <Brand />
          <nav>
            <Link href="/guides">Android guides</Link>
            <Link href="/collections">Collections</Link>
            <Link href="/about">File policy & takedowns</Link>
          </nav>
          {demo ? (
            <span className="badge">Demo catalog · Fictional apps</span>
          ) : (
            <small>© APK Fauji</small>
          )}
        </div>
      </footer>
      {!isDetail && !path.startsWith('/admin') && (
        <nav aria-label="Mobile" className="mobile-tabs">
          {tabs.map(([url, label, Glyph]) => (
            <Link key={url} href={url} aria-current={path === url ? 'page' : undefined}>
              <Glyph size={21} />
              {label}
            </Link>
          ))}
        </nav>
      )}
    </Data.Provider>
  )
}
export function BookmarkButton({ item }: { item: Pick<Item, 'slug' | 'name'> & { code: number } }) {
  const [saved, update] = useLocal<Record<string, number>>('saved', {})
  const on = !!saved[item.slug]
  useEffect(() => {
    if (on && saved[item.slug] < item.code) update({ ...saved, [item.slug]: item.code })
  }, [on, item.slug, item.code, saved, update])
  return (
    <button
      className="secondary bookmark"
      aria-pressed={on}
      onClick={() => {
        const next = { ...saved }
        if (on) delete next[item.slug]
        else next[item.slug] = item.code
        update(next)
      }}
    >
      {on ? <Check size={18} /> : <Bookmark size={18} />}
      {on ? 'Saved' : 'Save'}
    </button>
  )
}
