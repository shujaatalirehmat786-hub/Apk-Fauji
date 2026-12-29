import { z } from 'zod'
import { approved } from './policy'

export const currencies = [
  'USD',
  'PKR',
  'INR',
  'EUR',
  'GBP',
  'AED',
  'CAD',
  'AUD',
  'BDT',
  'IDR',
  'BRL',
  'JPY',
  'SAR',
] as const
const date = z.union([z.literal(''), z.iso.date()]).default('')
const flag = z.enum(['', 'yes', 'no', 'true', 'false', 'on', '1', '0']).default('')
const checked = (v: string) => ['yes', 'true', 'on', '1'].includes(v)
function videoId(value: string) {
  if (!value) return null
  try {
    const url = new URL(value)
    if (url.protocol !== 'https:' || url.username || url.password || url.port) return null
    const host = url.hostname
    const id =
      host === 'youtu.be'
        ? url.pathname.slice(1)
        : ['youtube.com', 'www.youtube.com', 'm.youtube.com'].includes(host)
          ? url.pathname === '/watch'
            ? url.searchParams.get('v')
            : url.pathname.match(/^\/(?:shorts|embed)\/([^/]+)$/)?.[1]
          : null
    return id && /^[\w-]{11}$/.test(id) ? id : null
  } catch {
    return null
  }
}
export const optionalDetails = z
  .object({
    firstRelease: date,
    price: z
      .string()
      .trim()
      .regex(/^(?:\d{1,7}(?:\.\d{1,2})?)?$/)
      .default(''),
    currency: z.union([z.literal(''), z.enum(currencies)]).default(''),
    tags: z.string().trim().max(320).default(''),
    videoUrl: z.string().trim().max(500).default(''),
    ratingsEnabled: flag,
    trackClicks: flag,
  })
  .superRefine((v, ctx) => {
    const issue = (path: string, message: string) =>
      ctx.addIssue({ code: 'custom', path: [path], message })
    if (Number(v.price) > 0 && !v.currency) issue('currency', 'Choose a currency for paid listings.')
    if (v.videoUrl && !videoId(v.videoUrl)) issue('videoUrl', 'Enter a valid YouTube video link.')
    const tags = v.tags
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean)
    if (tags.length > 10 || tags.some((t) => t.length > 30 || /[\r\n]/.test(t)))
      issue('tags', 'Use up to 10 tags of 30 characters each.')
  })
  .transform((v) => ({
    firstRelease: v.firstRelease ? new Date(v.firstRelease) : null,
    price: v.price ? Number(v.price).toFixed(2) : null,
    currency: Number(v.price) > 0 ? v.currency : null,
    videoId: videoId(v.videoUrl),
    tags: [
      ...new Set(
        v.tags
          .split(',')
          .map((t) => t.trim().toLowerCase())
          .filter(Boolean),
      ),
    ],
    ratingsEnabled: checked(v.ratingsEnabled),
    trackClicks: checked(v.trackClicks),
  }))
export function priceLabel(price: string | null, currency: string | null) {
  if (price === null) return null
  return Number(price) === 0 ? 'Free' : currency + ' ' + price
}
export const releaseFields = z.object({
  version: z
    .string()
    .trim()
    .regex(/^[A-Za-z0-9._+-]{1,50}$/),
  code: z.coerce.number().int().positive().max(2100000000),
  notes: z.string().trim().max(2000).default(''),
  released: date,
})
export function initialRelease(raw: Record<string, unknown>, packageId: string, host: string | null) {
  const meta = releaseFields.parse(raw)
  const sourceUrl = approved(String(raw.sourceUrl ?? '').trim(), host, packageId)
  if (!sourceUrl) throw new Error('Use the matching Google Play link or an approved publisher URL.')
  const size = z.coerce.number().positive().max(50000).parse(raw.sizeMB)
  const minApi = raw.minApi ? z.coerce.number().int().min(1).max(100).parse(raw.minApi) : null
  return {
    version: meta.version,
    code: meta.code,
    notes: meta.notes,
    permissions: [],
    permissionsKnown: false,
    released: meta.released ? new Date(meta.released) : new Date(),
    updateDate: meta.released ? new Date(meta.released) : null,
    variants: { create: { sourceUrl, size, minApi, abi: 'universal' } },
  }
}
