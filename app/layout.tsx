import './globals.css'
import { Shell } from '@/components/Browser'
import { base, demo } from '@/lib/db'
import { catalog } from '@/lib/catalog'
import { categories } from '@/lib/find'
import { cookies } from 'next/headers'
import type { Metadata, Viewport } from 'next'
export const metadata: Metadata = {
  metadataBase: new URL(base),
  title: { default: 'APK Fauji', template: '%s | APK Fauji' },
  description: 'Explore Android apps and games, compare releases and review download sources.',
  robots: { index: !demo, follow: !demo },
}
export const viewport: Viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover' }
export default async function Layout({ children }: { children: React.ReactNode }) {
  const [c, all] = await Promise.all([cookies(), catalog()])
  const theme = c.get('theme')?.value || ''
  const menus = Object.fromEntries(
    ['Games', 'Apps'].map((k) => [k, categories(all.filter((a) => a.kind === k))]),
  )
  return (
    <html lang="en" data-theme={theme}>
      <body>
        <Shell
          demo={demo}
          menus={menus}
          initialSaver={c.get('saver')?.value === '1'}
          initialTheme={theme}
        >
          {children}
        </Shell>
      </body>
    </html>
  )
}
