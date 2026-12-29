import type { Item, Build, FileInfo } from './catalog'
export const android: Record<number, string> = {
  21: '5',
  22: '5.1',
  23: '6',
  24: '7',
  25: '7.1',
  26: '8',
  27: '8.1',
  28: '9',
  29: '10',
  30: '11',
  31: '12',
  32: '12L',
  33: '13',
  34: '14',
  35: '15',
  36: '16',
  37: '17',
}
export const abis = ['arm64-v8a', 'armeabi-v7a', 'x86_64', 'x86']
export const requirement = (api: number | null) =>
  api ? (android[api] ? 'Android ' + android[api] + '+' : 'API ' + api + '+') : 'Unknown'
export const shortDate = (s: string) =>
  new Date(s).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  })
export const megabytes = (size: number) => Number(size.toFixed(2)) + ' MB'
export function match(v: Pick<FileInfo, 'abi' | 'minApi'>, api: number, cpus: string[]) {
  if (api && v.minApi && api < v.minApi)
    return {
      state: 'Mismatch',
      reason:
        'Needs ' +
        requirement(v.minApi).replace('+', ' or later') +
        '. You selected Android ' +
        android[api] +
        '.',
    }
  const generic = v.abi === 'universal'
  if (!generic && abis.includes(v.abi) && cpus.length && !cpus.includes(v.abi))
    return {
      state: 'Mismatch',
      reason: 'Needs ' + v.abi + '. Your selected processors do not include it.',
    }
  if (!api || !v.minApi)
    return {
      state: 'Unknown',
      reason: api ? 'Minimum Android version is unavailable.' : 'Select your Android version to check.',
    }
  if (!generic && (!cpus.length || !abis.includes(v.abi)))
    return {
      state: 'Unknown',
      reason: !cpus.length ? 'Select your CPU architecture.' : 'The CPU requirement is unavailable.',
    }
  return {
    state: 'Matches selected specs',
    reason: generic
      ? 'Meets the Android minimum. Universal build.'
      : 'Android and CPU requirements match.',
  }
}
export const bestFile = (r: Pick<Build, 'variants'>, api: number, cpus: string[]) =>
  r.variants
    .filter((v) => match(v, api, cpus).state === 'Matches selected specs')
    .sort((a, b) => a.size - b.size)[0]
export function compare(a: Build, b: Build) {
  const pair = a.variants
    .map((v) => [v, b.variants.find((w) => w.abi === v.abi && w.format === v.format)] as const)
    .find((x) => x[1])
  const known = a.permissionsKnown && b.permissionsKnown,
    first = pair?.[0],
    last = pair?.[1]
  return {
    first,
    last,
    difference: first && last ? Number((last.size - first.size).toFixed(2)) : null,
    added: known ? b.permissions.filter((p) => !a.permissions.includes(p)) : null,
    removed: known ? a.permissions.filter((p) => !b.permissions.includes(p)) : null,
  }
}
const clean = (s: string) => s.toLowerCase().trim()
function distance(a: string, b: string) {
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j)
  for (let i = 1; i <= a.length; i++) {
    const row = [i]
    for (let j = 1; j <= b.length; j++)
      row.push(Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + Number(a[i - 1] !== b[j - 1])))
    prev = row
  }
  return prev[b.length]
}
export function score(item: Pick<Item, 'packageId' | 'name' | 'publisher'>, query: string) {
  const q = clean(query),
    n = clean(item.name),
    p = clean(item.packageId),
    dev = clean(item.publisher.name)
  if (!q) return 1
  if (p === q) return 100
  if (n === q) return 95
  if (n.startsWith(q) || p.startsWith(q)) return 90
  if (n.includes(q) || p.includes(q)) return 80
  if (dev.includes(q)) return 75
  if (q.length < 3 || q.length > 80) return 0
  const d = Math.min(...[n, dev, ...n.split(' '), ...dev.split(' ')].map((w) => distance(w, q)))
  return d <= (q.length > 4 ? 2 : 1) ? 50 - d : 0
}
export type Params = Record<string, string | undefined>
export function find(items: Item[], p: Params) {
  const query = (p.q || '').slice(0, 100)
  const weights = new Map(
    items.map((a) => [a, Math.max(score(a, query), a.tags?.some((t) => t === clean(query)) ? 70 : 0)]),
  )
  const results = items.filter(
    (a) =>
      weights.get(a) &&
      (!p.type || p.type === a.kind) &&
      (!p.category || p.category === a.categoryId) &&
      a.releases[0].variants.some(
        (v) =>
          (!p.size || v.size < Number(p.size)) &&
          (!p.android || (v.minApi && v.minApi <= Number(p.android))),
      ),
  )
  return results.sort((a, b) =>
    p.sort === 'size'
      ? a.releases[0].variants[0].size - b.releases[0].variants[0].size
      : p.sort === 'date'
        ? b.releases[0].released.localeCompare(a.releases[0].released)
        : p.sort === 'name'
          ? a.name.localeCompare(b.name)
          : Number(weights.get(b)) - Number(weights.get(a)),
  )
}
export function categories(items: Item[]) {
  return [...new Map(items.map((a) => [a.categoryId, a.category])).values()].sort((a, b) =>
    a.name.localeCompare(b.name),
  )
}
export function ranked(items: Item[], kind: string) {
  const order = kind === 'Games' ? [3, 0, 6, 7, 8] : [13, 12, 16, 15, 17]
  return items
    .filter((a) => a.kind === kind)
    .sort(
      (a, b) =>
        (a.demo && order.includes(a.priority) ? order.indexOf(a.priority) : 100 + a.priority) -
        (b.demo && order.includes(b.priority) ? order.indexOf(b.priority) : 100 + b.priority),
    )
}
