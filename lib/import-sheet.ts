export const columns = [
  'name',
  'packageId',
  'publisher',
  'category',
  'tagline',
  'description',
  'version',
  'code',
  'notes',
  'sizeMB',
  'minApi',
  'sourceUrl',
  'slug',
  'kind',
  'seoTitle',
  'seoDescription',
  'released',
  'abi',
  'apkFile',
  'permissionRef',
  'expectedSigner',
  'firstRelease',
  'price',
  'currency',
  'tags',
  'videoUrl',
  'ratingsEnabled',
  'trackClicks',
] as const
export type SheetRow = Record<(typeof columns)[number], string>
export const maximumRows = 100
export const template = columns.join(',') + '\r\n'
export const slugify = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
export function sheetRows(matrix: unknown[][]): SheetRow[] {
  const [head, ...rows] = matrix
  if (!head || !rows.length) throw Error('Add at least one listing below the column names.')
  const keys = head.map((v) => String(v ?? '').trim())
  const unknown = keys.filter((k) => !columns.some((c) => c === k))
  if (unknown.length || new Set(keys).size !== keys.length)
    throw Error('Check unknown or repeated columns. Use the template. ' + unknown.join(', '))
  const missing = columns.slice(0, 6).filter((k) => !keys.includes(k))
  if (missing.length) throw Error('Missing columns · ' + missing.join(', '))
  const nonempty = rows.filter((row) => row.some((x) => String(x ?? '').trim()))
  if (!nonempty.length || nonempty.length > maximumRows)
    throw Error('Choose a sheet with 1 to 100 listings.')
  return nonempty.map((row) => {
    if (row.length > keys.length) throw Error('Extra cells found. Check commas and column names.')
    const data = Object.fromEntries(
      columns.map((k) => {
        const value = row[keys.indexOf(k)]
        return [k, value instanceof Date ? value.toISOString().slice(0, 10) : String(value ?? '').trim()]
      }),
    ) as SheetRow
    data.slug ||= slugify(data.name)
    data.kind ||= 'Games'
    data.abi ||= 'universal'
    return data
  })
}
export async function readSheetFile(file: File) {
  if (file.size > 1500000) throw Error('Choose a spreadsheet under 1.5 MB.')
  if (/\.xlsx$/i.test(file.name)) {
    const { readSheet } = await import('read-excel-file/browser')
    return sheetRows(await readSheet(file))
  }
  if (!/\.csv$/i.test(file.name)) throw Error('Choose a CSV or XLSX file.')
  const { parse } = await import('csv-parse/browser/esm/sync')
  const raw = await file.text()
  return sheetRows(
    parse(raw, {
      bom: true,
      skip_empty_lines: true,
      trim: true,
      relax_column_count_less: true,
      max_record_size: 24000,
    }),
  )
}
