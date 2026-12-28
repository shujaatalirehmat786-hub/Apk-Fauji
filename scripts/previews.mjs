// Original interface illustrations for the fictional listings.
import sharp from 'sharp'
import { readFileSync, mkdirSync } from 'node:fs'
const names = [
  ...readFileSync('prisma/seed.ts', 'utf8')
    .split('const posts')[0]
    .matchAll(/\[\s*'([^']+)'\s*,\s*'([^']+)'/g),
].map((m) => m[1])
const text = (x, y, label, size = 18, fill = '#fff', weight = 600) =>
  '<text x="' +
  x +
  '" y="' +
  y +
  '" font-family="Segoe UI,Arial" fill="' +
  fill +
  '" font-weight="' +
  weight +
  '" font-size="' +
  size +
  '">' +
  label +
  '</text>'
const rect = (x, y, w, h, fill, rx = 14) =>
  '<rect x="' +
  x +
  '" y="' +
  y +
  '" width="' +
  w +
  '" height="' +
  h +
  '" fill="' +
  fill +
  '" rx="' +
  rx +
  '"/>'
const svg = (w, h, content) =>
  Buffer.from(
    '<svg xmlns="http://www.w3.org/2000/svg" width="' +
      w +
      '" height="' +
      h +
      '" viewBox="0 0 ' +
      w +
      ' ' +
      h +
      '">' +
      content +
      '</svg>',
  )
const themes = [
  '#17744e',
  '#82298e',
  '#2a4154',
  '#1e72ba',
  '#4f42d3',
  '#b96310',
  '#392c73',
  '#cf2e44',
  '#146c64',
  '#222632',
  '#ba4421',
  '#6432ab',
]
const labels = [
  ['My journal', 'Trail map', 'Hike details'],
  ['Playlists', 'On repeat', 'Local tracks'],
  ['Projects', 'Timeline', 'Export'],
  ['Today', 'This week', 'Rainfall'],
  ['Inbox', 'Friends', 'Groups'],
  ['Folders', 'Recent files', 'Storage'],
  ['Tonight', 'Bedtime', 'Routine'],
  ['Library', 'Watchlist', 'Downloads'],
  ['Routes', 'Explore', 'Bookmarks'],
  ['Camera', 'Exposure', 'Gallery'],
  ['My day', 'Upcoming', 'Completed'],
  ['Bookcase', 'Reading', 'Highlights'],
]
const rows = [
  ['Pine ridge', 'Cedar Falls', 'Blue lake'],
  ['Sea breeze', 'Open road', 'Campfire'],
  ['Short films', 'Morning light', 'Cutaways'],
  ['Morning', 'Afternoon', 'Evening'],
  ['Weekend trip', 'Cycling club', 'Family'],
  ['Downloads', 'Work', 'My photos'],
  ['Dim lights', 'Wind down', 'Sleep'],
  ['Documentaries', 'Short films', 'Series'],
  ['Coastal walk', 'Old town', 'The lakes'],
  ['Wide angle', 'Portrait', 'Macro'],
  ['Call Alex', 'Buy groceries', 'Book tickets'],
  ['City of light', 'The long trip', 'Stories'],
]
mkdirSync('public/screens', { recursive: true })
for (const [i, name] of names.entries()) {
  const color = themes[i % 12],
    icon = await sharp('public/icons/' + i + (i < 12 ? '.webp' : '.svg'))
      .resize(240, 240)
      .png()
      .toBuffer()
  for (let k = 0; k < 3; k++) {
    const game = i < 12
    const title = game ? ['Play', 'Challenges', 'My progress'][k] : labels[i - 12][k]
    let content = rect(0, 0, 330, 525, game ? '#102235' : '#f1f6f4', 0)
    content +=
      rect(0, 0, 330, 200, game ? '#162c41' : color, 0) +
      text(23, 40, name, 18) +
      text(22, 94, title, 31)
    if (game) {
      content +=
        rect(20, 319, 290, 5, '#486376') +
        rect(20, 319, 65 + k * 78, 5, '#71e2bb') +
        text(22, 358, ['Season one', 'Daily missions', 'Level 12'][k], 19) +
        text(22, 389, ['Select a stage', '3 more to go', 'Personal best'][k], 16, '#c6e3fe') +
        rect(22, 432, 284, 58, '#8df4be', 25) +
        text(105, 469, ['Start game', 'View goals', 'Continue'][k], 19, '#111b25')
    } else {
      content +=
        rect(17, 135, 296, 129, 'white') +
        text(38, 177, ['Overview', 'My favorites', 'This week'][k], 19, color) +
        text(38, 223, ['Today', 'Saved', 'History'][k], 26, '#172d27')
      rows[i - 12].forEach((s, j) => {
        const y = 281 + j * 70
        content +=
          rect(17, y, 296, 60, 'white') +
          rect(32, y + 19, 22, 22, color, 7) +
          text(70, y + 37, s, 18, '#25312a') +
          text(282, y + 37, '›', 22, color)
      })
    }
    const scale = game ? 181 : 66
    await sharp(svg(330, 525, content))
      .composite([
        {
          input: await sharp(icon).resize(scale).png().toBuffer(),
          left: game ? 75 : 219,
          top: game ? 118 : 164,
        },
      ])
      .webp({ quality: 87 })
      .toFile('public/screens/' + name.toLowerCase().replaceAll(' ', '-') + '-' + k + '.webp')
  }
}
await sharp(
  svg(
    1200,
    630,
    rect(0, 0, 1200, 630, '#064b38', 0) +
      text(98, 273, 'APK Fauji', 104) +
      text(100, 355, 'Explore Android apps and games', 42, '#beffdb'),
  ),
)
  .png()
  .toFile('public/share.png')
console.log('Preview sets:', names.length)
