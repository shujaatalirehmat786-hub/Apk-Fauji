import { base, demo } from './db'
import type { Metadata } from 'next'
export const pageMeta = (
  title: string,
  path: string,
  description = 'Browse Android app releases, check version requirements and review file sources on APK Fauji.',
  privatePage = false,
): Metadata => ({
  title,
  description,
  alternates: { canonical: path },
  robots: privatePage || demo ? { index: false, follow: false } : { index: true, follow: true },
  openGraph: {
    title,
    description,
    url: base + path,
    images: ['/share.png'],
    type: 'website',
    siteName: 'APK Fauji',
  },
})
