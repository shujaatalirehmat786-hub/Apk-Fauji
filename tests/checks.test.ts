import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { bestFile, compare, match, score } from '../lib/find'
import { uploadIssue, approved, passed, destination, maxBytes } from '../lib/policy'
import type { Build, Item } from '../lib/catalog'
import { inspectMetadata, inspectSignature } from '../worker/archive'
const older = {
  permissionsKnown: true,
  permissions: ['Location', 'Storage'],
  variants: [
    { size: 39, abi: 'universal', format: 'APK', minApi: 29 },
    { size: 24, abi: 'arm64-v8a', format: 'APK', minApi: 29 },
  ],
} as Build
const latest = {
  permissionsKnown: true,
  permissions: ['Location', 'Photos'],
  variants: [{ size: 32, abi: 'arm64-v8a', format: 'APK', minApi: 33 }],
} as Build
test('Android 11 and version selection', () => {
  assert.equal(match(latest.variants[0], 30, ['arm64-v8a']).state, 'Mismatch')
  assert.equal(bestFile(latest, 30, ['arm64-v8a']), undefined)
  assert.equal(bestFile(older, 30, ['arm64-v8a']).size, 24)
  assert.equal(bestFile(older, 30, ['x86']).size, 39)
  assert.equal(match(older.variants[1], 30, []).state, 'Unknown')
  assert.equal(match(older.variants[1], 0, ['x86']).state, 'Mismatch')
  assert.equal(match({ minApi: null, abi: 'universal' }, 30, []).state, 'Unknown')
})
test('like-for-like comparison and unknown values', () => {
  const result = compare(older, latest)
  assert.equal(result.difference, 8)
  assert.deepEqual(result.added, ['Photos'])
  assert.deepEqual(result.removed, ['Storage'])
  assert.equal(compare({ ...older, permissionsKnown: false }, latest).added, null)
  assert.equal(compare({ ...older, variants: [older.variants[0]] }, latest).difference, null)
})
test('search rank and spelling', () => {
  const a = {
    name: 'Trail Notes',
    publisher: { name: 'Moss Works' },
    packageId: 'demo.moss.notes',
  } as Item
  const ranks = ['demo.moss.notes', 'Trail Notes', 'Trail', 'trali notes'].map((q) => score(a, q))
  assert.ok(ranks.every((v, i) => v > 0 && (!i || ranks[i - 1] > v)))
  assert.ok(score(a, 'Moss Works') > 0)
  assert.equal(score(a, 'zzzzzz'), 0)
})
const id = 'org.example.paper',
  play = 'https://play.google.com/store/apps/details?id=' + id
const host = 'author.example'
test('approved publisher and package-bound store links', () => {
  assert.equal(approved('https://author.example/app', host, id, host), 'https://author.example/app')
  assert.equal(approved(play, null, id), play)
  for (const url of [
    'http://author.example/app',
    'https://author.example.evil.org',
    'https://admin@author.example',
    play + '2',
    play + '&next=elsewhere',
  ])
    assert.equal(approved(url, host, id, host), null)
})
test('reject unexpected, large and unapproved uploads', () => {
  for (const [name, bytes] of [
    ['a.exe', 1234],
    ['a.apk', maxBytes + 1],
    ['../a.apk', 6],
  ] as const)
    assert.ok(uploadIssue(name, bytes, 'APK', 'ref', 'a'.repeat(64)))
  assert.ok(uploadIssue('a.apk', 4, 'APK', null, null))
  assert.ok(uploadIssue('a.apk', 4, 'XAPK', 'ref', 'a'.repeat(64)))
})
type Fixture = NonNullable<Parameters<typeof destination>[0]>
const fixture = () =>
  ({
    sourceUrl: play,
    status: 'PUBLISHED',
    release: {
      status: 'PUBLISHED',
      app: { status: 'PUBLISHED', demo: false, packageId: id, publisher: { host: null } },
    },
  }) as Fixture
test('each level of withdrawal blocks a delivery request, including a stale page', () => {
  const v = fixture()
  assert.equal(destination(v, false)?.external, play)
  for (const obj of [v, v.release, v.release.app]) {
    obj.status = 'WITHDRAWN'
    assert.equal(destination(v, false), null)
    obj.status = 'PUBLISHED'
  }
  v.release.app.demo = true
  assert.equal(destination(v, true), null)
})
test('uploaded files fail closed without consistent evidence', () => {
  const f = fixture()
  f.sourceUrl = null
  assert.equal(passed(f), false)
  assert.equal(destination(f, false), null)
  assert.equal(passed({ ...f, scan: 'PASSED', format: 'APK' }), false)
})
test('package metadata rejects a changed ID, SDK or ABI and signer', () => {
  const expected = { packageId: id, version: '1.0', code: 5, minApi: 29, abi: 'arm64-v8a' }
  const output = "package: name='org.example.paper' versionCode='5' versionName='1.0'\nsdkVersion:'29'"
  inspectMetadata(output, expected, ['arm64-v8a'])
  assert.throws(() => inspectMetadata(output, { ...expected, code: 6 }, ['arm64-v8a']))
  assert.throws(() => inspectMetadata(output, expected, []))
  assert.throws(() => inspectMetadata(output, { ...expected, minApi: 22 }, ['arm64-v8a']))
  assert.throws(() => inspectSignature('', 'a'.repeat(64)))
})
test('seeded preview media is present', () => {
  for (let i = 0; i < 24; i++)
    assert.ok(readFileSync('public/icons/' + i + (i < 12 ? '.webp' : '.svg')).length > 60)
})
