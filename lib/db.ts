import { PrismaClient } from '@prisma/client'
import { PrismaPg } from '@prisma/adapter-pg'
export const demo = process.env.DEMO_MODE !== 'false'
export const base = process.env.SITE_URL || 'http://127.0.0.1:3100'
const g = globalThis as unknown as { faujiDetailsDb?: PrismaClient }
export const db = (g.faujiDetailsDb ??= new PrismaClient({
  adapter: new PrismaPg({
    connectionString: process.env.DATABASE_URL,
    max: demo ? 1 : 8,
    connectionTimeoutMillis: 12000,
  }),
}))
