import { base, demo } from '@/lib/db'
import type { MetadataRoute } from 'next'
export const dynamic = 'force-dynamic'
export default function robots(): MetadataRoute.Robots {
  return demo
    ? { rules: { userAgent: '*', disallow: '/' } }
    : {
        rules: { userAgent: '*', allow: ['/', '/api/images/'], disallow: ['/api/', '/admin'] },
        sitemap: base + '/sitemap.xml',
      }
}
