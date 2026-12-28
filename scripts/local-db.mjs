import { PGlite } from '@electric-sql/pglite'
import { PGLiteSocketServer } from '@electric-sql/pglite-socket'
import { readFileSync, mkdirSync, readdirSync } from 'node:fs'
mkdirSync('.local', { recursive: true })
const db = await PGlite.create('.local/data')
await db.exec('CREATE TABLE IF NOT EXISTS "_preview" (name TEXT PRIMARY KEY)')
for (const f of readdirSync('prisma/migrations', { withFileTypes: true })
  .filter((x) => x.isDirectory())
  .map((x) => x.name)
  .sort()) {
  if (!(await db.query('SELECT 1 FROM "_preview" WHERE name=$1', [f])).rows.length) {
    await db.transaction(async (tx) => {
      await tx.exec(readFileSync('prisma/migrations/' + f + '/migration.sql', 'utf8'))
      await tx.query('INSERT INTO "_preview" VALUES ($1)', [f])
    })
  }
}
const server = new PGLiteSocketServer({ db, host: '127.0.0.1', port: 5482, maxConnections: 32 })
await server.start()
console.log('Local database ready at 127.0.0.1:5482')
for (const event of ['SIGINT', 'SIGTERM'])
  process.once(event, async () => {
    await server.stop()
    await db.close()
    process.exit(0)
  })
