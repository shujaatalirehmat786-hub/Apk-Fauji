import { randomUUID } from 'node:crypto'
import sharp from 'sharp'
import type { Listing } from '@prisma/client'
import { defaultIcon, formats, maxBatchBytes, maxImageBytes, maxScreens } from './image-limits'

export class ListingError extends Error {}
export const imagePrefix = '/api/images/'
type Kind = 'logo' | 'banner' | 'screenshot'

export async function optimizeImage(file: File, kind: Kind) {
  if (!formats.includes(file.type) || !file.size || file.size > maxImageBytes)
    throw new ListingError('Choose a JPG, PNG or WebP image up to 8 MB.')
  const bytes = Buffer.from(await file.arrayBuffer())
  // Let only the three supported binary formats reach the decoder.
  const format = bytes.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex'))
    ? 'png'
    : bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255
      ? 'jpeg'
      : bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP'
        ? 'webp'
        : null
  if (!format || file.type !== 'image/' + format)
    throw new ListingError('The image content does not match its file type.')
  try {
    const image = sharp(bytes, { limitInputPixels: 25000000, failOn: 'warning' })
    const info = await image.metadata()
    if (info.format !== format || (info.pages ?? 1) > 1) throw new Error('Unsupported format')
    const transformed = image.rotate()
    if (kind === 'logo') transformed.resize(512, 512, { fit: 'contain', background: '#00000000' })
    else
      transformed.resize(kind === 'banner' ? 1920 : 2048, kind === 'banner' ? 1080 : 2048, {
        fit: 'inside',
        withoutEnlargement: true,
      })
    const output = await transformed.webp({ quality: 88, effort: 3 }).toBuffer()
    if (output.length > maxImageBytes) throw new Error('Image too large')
    return new Uint8Array(output)
  } catch {
    throw new ListingError('Could not read this ' + kind + '. Choose a still image under 25 megapixels.')
  }
}
type Current = Pick<Listing, 'icon' | 'art' | 'screens'>
export async function prepareImages(form: FormData, current: Current | null) {
  const screens = form.getAll('screens')
  const captions = form.getAll('caption')
  if (screens.length > maxScreens || screens.length !== captions.length)
    throw new ListingError('Choose up to ' + maxScreens + ' screenshots.')
  const screenLabels = captions.map((label) => {
    if (typeof label !== 'string' || label.trim().length > 80)
      throw new ListingError('Keep each caption under 80 characters.')
    return label.trim()
  })
  const pending: { id: string; bytes: Uint8Array<ArrayBuffer> }[] = []
  const retained: string[] = []
  let total = 0
  async function read(value: FormDataEntryValue, kind: Kind, previous: string[]) {
    if (typeof value === 'string') {
      if (!previous.includes(value))
        throw new ListingError('An existing image changed. Reload the listing before saving.')
      if (value.startsWith(imagePrefix)) retained.push(value.slice(imagePrefix.length))
      return value
    }
    total += value.size
    if (total > maxBatchBytes) throw new ListingError('Select up to 40 MB of new images per save.')
    const id = randomUUID()
    pending.push({ id, bytes: await optimizeImage(value, kind) })
    return imagePrefix + id
  }
  const logo = form.get('logo'),
    banner = form.get('banner')
  const icon = logo ? await read(logo, 'logo', current ? [current.icon] : []) : defaultIcon
  const art = banner ? await read(banner, 'banner', current?.art ? [current.art] : []) : null
  const paths: string[] = []
  for (const screen of screens) paths.push(await read(screen, 'screenshot', current?.screens ?? []))
  return { fields: { icon, art, screens: paths, screenLabels }, pending, retained }
}
