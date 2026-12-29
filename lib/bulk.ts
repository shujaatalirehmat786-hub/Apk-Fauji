import { optionalDetails } from './details'
import { z } from 'zod'
import { article } from './article'
import { approved, uploadIssue } from './policy'
import { abis } from './find'
import { slugify, type SheetRow } from './import-sheet'
import { editorialTips, searchCopy } from './seo'
const rowSchema = z.object({
  name: z.string().min(1).max(100),
  slug: z
    .string()
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
    .max(90),
  packageId: z
    .string()
    .regex(/^[A-Za-z]\w*(\.[A-Za-z]\w*)+$/)
    .max(150),
  publisher: z
    .string()
    .max(80)
    .refine((v) => !!slugify(v)),
  category: z
    .string()
    .max(40)
    .refine((v) => !!slugify(v)),
  tagline: z.string().min(4).max(130),
  description: article,
  kind: z.enum(['Games', 'Apps']),
  seoTitle: z.string().max(100),
  seoDescription: z.string().max(250),
  version: z.union([z.literal(''), z.string().regex(/^[A-Za-z0-9._+-]{1,50}$/)]),
  code: z.union([z.literal(''), z.coerce.number().int().positive().max(2100000000)]),
  released: z.union([z.literal(''), z.iso.date()]),
  notes: z.string().max(2000),
  sizeMB: z.union([z.literal(''), z.coerce.number().positive().max(50000)]),
  minApi: z.union([z.literal(''), z.coerce.number().int().min(1).max(100)]),
  abi: z.enum(['universal', ...abis]),
  sourceUrl: z.string().max(2048),
  apkFile: z.string().max(200),
  permissionRef: z.string().max(500),
  expectedSigner: z.string().max(100),
})
type Existing = { slug: string; packageId: string }
export function inspectRows(
  rows: SheetRow[],
  existing: Existing[],
  publishers: { slug: string; host: string | null; name: string }[],
  enabled: boolean,
) {
  const owners = new Map(publishers.map((p) => [p.slug, p]))
  const categories = new Map<string, string>()
  const repeated = (value: string, values: string[]) =>
    values.filter((v) => v.toLowerCase() === value.toLowerCase()).length > 1
  return rows.map((row) => {
    const errors: string[] = []
    const tips = editorialTips(row)
    const details = optionalDetails.safeParse(row)
    if (!details.success) errors.push(...details.error.issues.map((i) => i.message))
    const parsed = rowSchema.safeParse(row)
    if (!parsed.success)
      errors.push('Check ' + parsed.error.issues.map((i) => i.path.join('.')).join(', '))
    if (
      !parsed.success &&
      parsed.error.issues.some((i) => i.path[0] === 'description' && i.code === 'custom')
    )
      errors.push('Keep the description to 2,000 words or fewer.')
    for (const key of ['slug', 'packageId'] as const) {
      if (existing.some((v) => v[key] === row[key])) errors.push(key + ' already in catalog')
      if (
        repeated(
          row[key],
          rows.map((v) => v[key]),
        )
      )
        errors.push('Duplicate ' + key)
    }
    const developer = slugify(row.publisher),
      categoryId = slugify(row.category)
    const owner = owners.get(developer)
    const host = owner?.host ?? null
    if (owner && owner.name.toLowerCase() !== row.publisher.toLowerCase())
      errors.push('Publisher slug conflicts with ' + owner.name)
    if (!owner) owners.set(developer, { slug: developer, name: row.publisher, host: null })
    if (categories.has(categoryId) && categories.get(categoryId) !== row.category.toLowerCase())
      errors.push('Category slug conflict')
    categories.set(categoryId, row.category.toLowerCase())
    if (
      repeated(
        searchCopy(row).title,
        rows.map((x) => searchCopy(x).title),
      )
    )
      tips.push('Repeated search title. Make it specific.')
    if (
      repeated(
        row.description,
        rows.map((x) => x.description),
      )
    )
      tips.push('Repeated description. Write original copy before publishing.')
    const sourceUrl = approved(row.sourceUrl, host, row.packageId)
    const signer = row.expectedSigner.toLowerCase().replaceAll(':', '')
    const hasRelease = !!(
      row.apkFile ||
      row.sourceUrl ||
      row.version ||
      row.code ||
      row.notes ||
      row.sizeMB ||
      row.minApi ||
      row.released
    )
    if (hasRelease && (!row.version || !row.code || !row.sizeMB))
      errors.push('Provide version, code and sizeMB for a release.')
    if (row.apkFile) {
      if (!enabled) errors.push('APK hosting is off. Use an official link.')
      if (row.sourceUrl) errors.push('Choose either an APK or a link.')
      if (
        repeated(
          row.apkFile,
          rows.map((x) => x.apkFile),
        )
      )
        errors.push('Repeated APK filename')
      const issue = uploadIssue(
        row.apkFile,
        Math.round(Number(row.sizeMB) * 1048576),
        'APK',
        row.permissionRef,
        signer,
      )
      if (issue) errors.push(issue)
    } else if (hasRelease && !sourceUrl)
      errors.push(
        'Use https://play.google.com/store/apps/details?id=' +
          row.packageId +
          ' or an approved publisher URL.',
      )
    return { errors, tips, developer, categoryId, sourceUrl, signer, hasRelease, details: details.data }
  })
}
