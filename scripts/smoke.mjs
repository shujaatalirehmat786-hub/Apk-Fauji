// Check the built server in a temporary, loopback-only process.
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import assert from 'node:assert/strict'
import { setTimeout as delay } from 'node:timers/promises'
const url = 'http://127.0.0.1:3136'
const app = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'start', '-H', '127.0.0.1', '-p', '3136'], {
  env: { ...process.env, SITE_URL: url },
  windowsHide: true,
  stdio: ['ignore', 'pipe', 'inherit'],
})
try {
  let ready = false
  app.stdout.on('data', chunk => {
    if (chunk.toString().includes('Ready in')) ready = true
  })
  for (let i = 0; i < 150 && !ready && app.exitCode === null; i++) await delay(200)
  assert.ok(ready, 'Server did not start')
  for (const path of ['/', '/search?q=trail', '/app/trail-notes', '/app/trail-notes/versions', '/app/trail-notes/download/trail-notes-2-arm64-v8a', '/admin']) {
    const response = await fetch(url + path)
    // Next includes inactive fallback UI in the serialized router tree.
    const html = (await response.text()).replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '')
    assert.equal(response.status, 200)
    assert.ok(html.includes('<h1') && !html.includes('Page unavailable') && !html.includes('Couldn’t load this page'))
    assert.equal(response.headers.get('x-robots-tag'), 'noindex, nofollow')
    console.log(path, response.status, Buffer.byteLength(html), 'bytes')
  }
} finally {
  if (app.exitCode === null) {
    const done = once(app, 'exit')
    app.kill()
    await done
  }
}
