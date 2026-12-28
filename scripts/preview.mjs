import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { randomBytes } from 'node:crypto'
import { spawn } from 'node:child_process'
import { parse } from 'dotenv'
if (!existsSync('.env')) {
  const env = readFileSync('.env.example', 'utf8')
    .replace('SESSION_SECRET=', 'SESSION_SECRET=' + randomBytes(32).toString('hex'))
    .replace('ADMIN_EMAIL=', 'ADMIN_EMAIL=owner@demo.local')
    .replace('ADMIN_PASSWORD=', 'ADMIN_PASSWORD=' + randomBytes(18).toString('base64url'))
  writeFileSync('.env', env, { mode: 0o600, flag: 'wx' })
}
const local = parse(readFileSync('.env'))
if (
  local.DEMO_MODE !== 'true' ||
  local.DATABASE_URL !== 'postgresql://postgres:postgres@127.0.0.1:5482/postgres' ||
  (process.env.DATABASE_URL && process.env.DATABASE_URL !== local.DATABASE_URL)
)
  throw new Error('preview only runs against the local demo database')
Object.assign(process.env, local)
const child = (args) => spawn(process.execPath, args, { stdio: 'inherit' })
const run = (args) =>
  new Promise((resolve, reject) =>
    child(args).on('exit', (code) => (code === 0 ? resolve() : reject(Error('Failed ' + args[0])))),
  )
await import('./local-db.mjs')
await run(['node_modules/tsx/dist/cli.mjs', 'prisma/seed.ts'])
if (!process.argv.includes('--db-only')) {
  const production = process.argv.includes('--production')
  await run([
    'node_modules/next/dist/bin/next',
    production ? 'start' : 'dev',
    ...(production ? [] : ['--webpack']),
    '-H',
    '127.0.0.1',
    '-p',
    '3100',
  ])
  process.exit(0)
}
