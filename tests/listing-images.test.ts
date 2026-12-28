import { test } from 'node:test'
import assert from 'node:assert/strict'
import sharp from 'sharp'
import { optimizeImage, prepareImages } from '../lib/listing-images'
import { maxScreens, maxImageBytes, defaultIcon } from '../lib/image-limits'

test('uploaded logos are square and landscape screenshots stay uncropped', async () => {
  const pixels = await sharp({ create: { width: 480, height: 240, channels: 3, background: '#086751' } })
    .png()
    .toBuffer()
  const file = new File([new Uint8Array(pixels)], 'screen.png', { type: 'image/png' })
  const logo = await sharp(await optimizeImage(file, 'logo')).metadata()
  assert.deepEqual([logo.width, logo.height, logo.format], [512, 512, 'webp'])
  const screen = await sharp(await optimizeImage(file, 'screenshot')).metadata()
  assert.deepEqual([screen.width, screen.height, screen.format], [480, 240, 'webp'])
})

test('mislabelled and oversize uploads are rejected', async () => {
  await assert.rejects(optimizeImage(new File(['invalid'], 'icon.png', { type: 'image/png' }), 'logo'))
  await assert.rejects(
    optimizeImage(
      new File([new Uint8Array(maxImageBytes + 1)], 'logo.webp', { type: 'image/webp' }),
      'logo',
    ),
  )
  await assert.rejects(
    optimizeImage(new File(['<svg/>'], 'icon.svg', { type: 'image/svg+xml' }), 'logo'),
  )
})

test('preserve current screens and reject arbitrary paths and excess images', async () => {
  const form = new FormData()
  form.append('screens', '/screens/trail-notes-0.webp')
  form.append('caption', 'Home')
  await assert.rejects(prepareImages(form, null))
  const current = { icon: defaultIcon, art: null, screens: ['/screens/trail-notes-0.webp'] }
  const result = await prepareImages(form, current)
  assert.deepEqual(result.fields.screens, current.screens)
  assert.deepEqual(result.fields.screenLabels, ['Home'])
  assert.equal(result.pending.length, 0)
  for (let i = 0; i < maxScreens; i++) {
    form.append('screens', current.screens[0])
    form.append('caption', '')
  }
  await assert.rejects(prepareImages(form, current))
})
