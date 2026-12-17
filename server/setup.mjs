import { connectDatabase, schema } from './database.mjs'
const db = await connectDatabase({ url: process.env.DATABASE_URL })
try {
  await db.transaction((tx) => tx.query(schema))
  console.log('Academy schema ready.')
} finally {
  await db.close()
}
