import { readFile } from 'node:fs/promises'
import { Pool } from 'pg'
export const schema = await readFile(
  new URL('../db/schema.sql', import.meta.url),
  'utf8',
)

export async function connectDatabase({ demo, directory, url }) {
  if (demo) {
    const { PGlite } = await import('@electric-sql/pglite')
    const db = new PGlite(directory)
    await db.exec(schema)
    return db
  }
  if (!url)
    throw new Error('DATABASE_URL is required for the Academy database.')
  const pool = new Pool({
    connectionString: url,
    max: 8,
    connectionTimeoutMillis: 10000,
  })
  return {
    query: (sql, args) => pool.query(sql, args),
    close: () => pool.end(),
    async transaction(work) {
      const client = await pool.connect()
      try {
        await client.query('begin')
        const result = await work(client)
        await client.query('commit')
        return result
      } catch (error) {
        await client.query('rollback')
        throw error
      } finally {
        client.release()
      }
    },
  }
}
