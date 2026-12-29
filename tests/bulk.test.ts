import test from 'node:test'
import assert from 'node:assert/strict'
import { sheetRows, columns } from '../lib/import-sheet'
import { inspectRows } from '../lib/bulk'
import { searchCopy } from '../lib/seo'
const link = 'https://play.google.com/store/apps/details?id=org.test.game'
const values = [
  'Space Grid',
  'org.test.game',
  'Studio',
  'Puzzle',
  'Move planets around a grid.',
  'Place each planet into its orbit in this puzzle.',
  '1.0',
  1,
  'Initial release',
  12,
  24,
  link,
]
const [game] = sheetRows([[...columns], values])
test('Spreadsheet defaults, limits, and custom search copy', () => {
  assert.equal(game.slug, 'space-grid')
  assert.equal(game.kind, 'Games')
  assert.equal(searchCopy(game).title, 'Space Grid for Android')
  assert.equal(searchCopy({ ...game, seoTitle: 'Orbit puzzle' }).title, 'Orbit puzzle')
  assert.throws(() => sheetRows([[...columns, ...columns], values]))
  assert.throws(() => sheetRows([[...columns], ...Array(101).fill(values)]))
})
test('Only matching official links accepted. Repeated records blocked.', () => {
  const inspect = (rows: (typeof game)[]) => inspectRows(rows, [], [], false)[0]
  assert.deepEqual(inspect([game]).errors, [])
  assert.ok(inspect([game, game]).errors.length)
  assert.ok(inspect([{ ...game, sourceUrl: link + '2' }]).errors.length)
  assert.ok(inspect([{ ...game, sourceUrl: 'https://unknown.invalid' }]).errors.length)
  assert.ok(inspectRows([game], [game], [], false)[0].errors.length)
})
test('Hosted batches require enabled hosting, file permission and fingerprint', () => {
  const apk = {
    ...game,
    sourceUrl: '',
    apkFile: 'game.apk',
    permissionRef: 'rights',
    expectedSigner: 'a'.repeat(64),
  }
  assert.ok(inspectRows([apk], [], [], false)[0].errors.length)
  assert.ok(inspectRows([{ ...apk, expectedSigner: '' }], [], [], true)[0].errors.length)
  assert.deepEqual(inspectRows([apk], [], [], true)[0].errors, [])
})
