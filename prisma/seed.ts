import 'dotenv/config'
import { db, demo } from '../lib/db'
import { encode } from '../lib/password'
const titles = [
  [
    'Apex Rush',
    'Racing',
    'Race through mountain passes and master every drift.',
    186,
    'Switchback Studio',
    'New coastal sprint and tighter steering on wet roads.',
  ],
  [
    'Frost Raiders',
    'Strategy',
    'Lead a clan across the frozen north.',
    92,
    'Northhelm',
    'Build a winter outpost and train your shield bearers.',
  ],
  [
    'Bamboo Dash',
    'Arcade',
    'Leap over waterfalls in a bamboo forest.',
    38,
    'Tiny Orchard',
    'New riverside course and daily speed runs.',
  ],
  [
    'Strike Ops',
    'Action',
    'Lead your squad through tense tactical battles.',
    482,
    'Black Kite',
    'New desert arena and an offline training mode.',
  ],
  [
    'Gem Quest',
    'Puzzle',
    'Match glowing jewels in forgotten temples.',
    42,
    'Tiny Orchard',
    'Find eight hidden rooms beneath the temple.',
  ],
  [
    'Goal Blitz',
    'Sports',
    'Score the winning goal in a quick league match.',
    116,
    'Pitch Labs',
    'Play extra time in the new stadium.',
  ],
  [
    'Etherbound',
    'Role Playing',
    'Draw your bow and defend the crystal realm.',
    326,
    'Northhelm',
    'Explore the Moonlit Valley and unlock ice arrows.',
  ],
  [
    'Harvest Lane',
    'Simulation',
    'Tend your farm and make new friends in the valley.',
    69,
    'Tiny Orchard',
    'Plant sunflowers and meet your first calf.',
  ],
  [
    'Star Vector',
    'Arcade',
    'Dodge asteroids and race across the stars.',
    44,
    'Black Kite',
    'Fly a new high-speed interceptor.',
  ],
  [
    'Block Burst',
    'Puzzle',
    'Fit colorful pieces together to clear the board.',
    21,
    'Moss Works',
    'Try endless mode with no timer.',
  ],
  [
    'Drake Isles',
    'Adventure',
    'Raise a tiny dragon and explore floating islands.',
    81,
    'Northhelm',
    'New hatchling and sunset island.',
  ],
  [
    'Shadow Path',
    'Action',
    'Cross moonlit rooftops without being seen.',
    152,
    'Black Kite',
    'Try a new rooftop stealth mission.',
  ],
  [
    'Trail Notes',
    'Productivity',
    'Keep a private, offline journal of every hike.',
    32,
    'Moss Works',
    'Pin photos to journal entries and search by trail name.',
  ],
  [
    'Wavebox',
    'Music',
    'Organize your music library and play local tracks.',
    28,
    'Signal House',
    'Save custom equalizer presets.',
  ],
  [
    'LumaCut',
    'Video',
    'Trim clips and cut together short films.',
    84,
    'Daylight Labs',
    'Export portrait clips with improved color controls.',
  ],
  [
    'Cirro Weather',
    'Weather',
    'See the next rain shower at a glance.',
    15,
    'Moss Works',
    'View hourly precipitation charts.',
  ],
  [
    'Orbit Chat',
    'Communication',
    'Bring group conversations into one inbox.',
    46,
    'Signal House',
    'Organize threads with color labels.',
  ],
  [
    'Vault Files',
    'Tools',
    'Find documents and sort folders by size.',
    18,
    'Daylight Labs',
    'Compare folder sizes and find duplicates.',
  ],
  [
    'Lunar Sleep',
    'Health',
    'Set a bedtime schedule and wind down.',
    27,
    'Moss Works',
    'Create different routines for weekends.',
  ],
  [
    'Reelplay',
    'Video',
    'Play local films with custom subtitles.',
    39,
    'Signal House',
    'Adjust subtitle timing in small steps.',
  ],
  [
    'Wayfinder',
    'Travel',
    'Store walking routes for offline trips.',
    66,
    'Switchback Studio',
    'Save reference points along each path.',
  ],
  [
    'Iris Camera',
    'Photography',
    'Shoot with manual exposure and focus.',
    22,
    'Daylight Labs',
    'Lock exposure while framing a shot.',
  ],
  [
    'Tidy Tasks',
    'Productivity',
    'Plan a short, focused list for each day.',
    12,
    'Moss Works',
    'Move tasks to tomorrow with one tap.',
  ],
  [
    'Pagefold',
    'Books',
    'Read and annotate your own digital books.',
    25,
    'Signal House',
    'Save multiple bookmarks in each chapter.',
  ],
] as const
const posts = [
  [
    'choose-an-apk',
    'How to pick the right APK for your phone',
    'Match your Android version and processor before downloading.',
    'Compatibility',
    'Find the Android version in Settings under About phone. In APK Fauji, open Check my phone and select that version. An app with a higher minimum needs a newer system.\n\nYour processor may support several instruction sets. Check the manufacturer’s specifications. If you are unsure, leave the selection unknown. A universal package may be larger.\n\nA match only covers the specifications you selected. Hardware, available storage and publisher restrictions can still affect installation.',
  ],
  [
    'apk-and-xapk',
    'APK and XAPK explained',
    'Understand what comes in a single package and what needs extra files.',
    'File formats',
    'An APK is an Android application package. Some apps need several packages, assets or language files. An XAPK can bundle these parts together.\n\nFor a split package, use the publisher’s documented installation route or official store. Renaming a bundle does not turn it into a standalone APK.',
  ],
  [
    'save-mobile-data',
    'Use less data when browsing apps',
    'Skip heavy images and compare file sizes before you download.',
    'Data saver',
    'Turn on Data saver in the navigation bar. App icons will stay visible, while banners and full screenshots wait until you request them.\n\nChoose the release you need, then check your phone specifications. Compare the sizes of matching files. Avoid switching to an outdated version just to save a few megabytes.',
  ],
]
const slugify = (s: string) => s.toLowerCase().replaceAll(' ', '-')
async function seed() {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase(),
    password = process.env.ADMIN_PASSWORD
  if (email && password && password.length >= 16)
    await db.account.upsert({
      where: { email },
      update: {},
      create: { email, password: encode(password), role: 'ADMIN' },
    })
  for (const [slug, title, intro, topic, body] of posts)
    await db.article.upsert({
      where: { slug },
      update: {},
      create: { slug, title, intro, body, topic, published: true },
    })
  if (!demo) return
  for (const [i, [name, category, tagline, size, publisher, notes]] of titles.entries()) {
    const slug = slugify(name),
      developer = slugify(publisher),
      categoryId = slugify(category),
      trail = slug === 'trail-notes'
    const feature = [0, 6, 7].indexOf(i)
    const art = feature < 0 ? null : '/art/' + ['apex', 'archer', 'farm'][feature] + '.webp'
    const icon = '/icons/' + i + (i < 12 ? '.webp' : '.svg')
    const kind = i < 12 ? 'Games' : 'Apps'
    const count = trail ? 3 : i % 3 === 0 ? 2 : 1
    const releases = Array.from({ length: count }, (_, index) => {
      const code = count - index,
        id = slug + '-' + code,
        minApi = trail ? (code === 3 ? 33 : code === 2 ? 29 : 26) : [28, 26, 24, 30, 23, 26][i % 6]
      const variants = (trail ? ['arm64-v8a', 'universal'] : ['universal']).map((abi, j) => ({
        id: id + '-' + abi,
        abi,
        minApi,
        size: trail
          ? [
              [16, 25],
              [24, 39],
              [32, 45],
            ][code - 1][j]
          : size - index * 3,
        status: 'PUBLISHED' as const,
        format: i === 6 ? 'XAPK' : 'APK',
      }))
      return {
        id,
        code,
        version: trail ? String(code) + '.0' : code + '.' + ((i + 4) % 8) + '.' + ((i + 2) % 7),
        released: new Date(Date.UTC(2026, 10, 28 - ((i * 7) % 24) - index * 45)),
        notes:
          index === 0
            ? notes
            : index === 1
              ? 'Save entries offline and organize favorites by date.'
              : 'First release with local journal storage.',
        permissions: trail
          ? code === 3
            ? ['Photos', 'Location']
            : code === 2
              ? ['Location', 'Storage']
              : ['Storage']
          : i < 12
            ? ['Network']
            : ['Notifications'],
        status: 'PUBLISHED' as const,
        variants: { create: variants },
      }
    })
    await db.listing.upsert({
      where: { slug },
      update: {},
      create: {
        slug,
        name,
        kind,
        packageId: 'demo.' + developer.replaceAll('-', '') + '.' + slug.replaceAll('-', ''),
        icon,
        art,
        tagline,
        description:
          tagline +
          ' ' +
          (trail
            ? 'Write a field journal without a connection. Keep route notes and photos together, then look back through each day of a trip.'
            : notes +
              ' This ' +
              category.toLowerCase() +
              ' ' +
              (i < 12 ? 'game' : 'app') +
              ' is part of the APK Fauji demo catalog by ' +
              publisher +
              '.'),
        screens: [0, 1, 2].map((n) => '/screens/' + slug + '-' + n + '.webp'),
        featured: feature < 0 ? null : feature + 1,
        priority: i,
        demo: true,
        status: 'PUBLISHED',
        category: {
          connectOrCreate: { where: { slug: categoryId }, create: { slug: categoryId, name: category } },
        },
        publisher: {
          connectOrCreate: { where: { slug: developer }, create: { slug: developer, name: publisher } },
        },
        releases: { create: releases },
      },
    })
  }
  for (const [slug, title, description, ids] of [
    [
      'small-games',
      'Pocket-sized games',
      'Short sessions and small files. Each pick is under 50 MB.',
      [2, 4, 8, 9],
    ],
    [
      'outdoors',
      'The weekend explorer',
      'Plan a walk, check the clouds and record the journey.',
      [12, 15, 20, 21],
    ],
    [
      'creators',
      'Mobile studio',
      'Edit the footage, add a soundtrack and organize your project.',
      [14, 13, 21, 17],
    ],
  ] as const)
    await db.collection.upsert({
      where: { slug },
      update: {},
      create: {
        slug,
        title,
        description,
        demo: true,
        apps: { connect: ids.map((i) => ({ slug: slugify(titles[i][0]) })) },
      },
    })
  console.log('Demo ready · 24 apps and games')
}
seed().finally(() => db.$disconnect())
