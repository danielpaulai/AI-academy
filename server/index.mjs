import express from 'express'
import { createClient } from '@supabase/supabase-js'
import { mkdir } from 'node:fs/promises'
import { resolve } from 'node:path'
import { connectDatabase } from './database.mjs'
import { createApi } from './api.mjs'
const env = process.env
const dev = process.argv.includes('--dev')
const demo =
  process.argv.includes('--demo') || (dev && env.ACADEMY_MODE !== 'live')
if (!demo) {
  const required = [
    'DATABASE_URL',
    'APP_URL',
    'SUPABASE_URL',
    'SUPABASE_PUBLISHABLE_KEY',
    'DIGISTORE_PRODUCT_ID',
    'DIGISTORE_IPN_SECRET',
    'DIGISTORE_API_KEY',
    'DIGISTORE_CHECKOUT_URL',
    'RESEND_FROM',
    'RESEND_API_KEY',
  ]
  const missing = required.filter((k) => !env[k])
  if (missing.length)
    throw new Error(
      `Missing live configuration: ${missing.join(', ')}. Use npm run dev for a local preview.`,
    )
}
if (demo) await mkdir('.data', { recursive: true })
const db = await connectDatabase({
  demo,
  directory: '.data/preview',
  url: env.DATABASE_URL,
})
const auth = demo
  ? null
  : createClient(env.SUPABASE_URL, env.SUPABASE_PUBLISHABLE_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
    }).auth
const app = express()
app.disable('x-powered-by')
app.use((_req, res, next) => {
  res.set({
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'X-Frame-Options': 'DENY',
  })
  next()
})
app.use('/api', createApi({ db, env, demo, auth }))
if (dev) {
  const { createServer } = await import('vite')
  const vite = await createServer({
    server: {
      middlewareMode: true,
      fs: {
        deny: [
          '.env',
          '.env.*',
          '**/server/**',
          '**/db/**',
          '**/media/**',
          '**/.data/**',
          '**/.git/**',
          '**/*.{crt,pem}',
        ],
      },
    },
  })
  app.use(vite.middlewares)
} else {
  app.use(express.static(resolve('dist')))
  app.get('/{*path}', (_req, res) => res.sendFile(resolve('dist/index.html')))
}
app.use((err, _req, res, _next) => {
  console.error('Academy request failed:', err.code ?? err.name)
  res
    .status(err.status || 500)
    .json({ error: 'The request could not be completed. Please try again.' })
})
const host = env.HOST || (demo || dev ? '127.0.0.1' : '0.0.0.0')
const port = Number(env.PORT || 5173)
const http = app.listen(port, host, () =>
  console.log(
    `AI Academy (${demo ? 'preview' : 'live'}) at http://${host}:${port}`,
  ),
)
for (const signal of ['SIGINT', 'SIGTERM'])
  process.once(signal, () =>
    http.close(async () => {
      await db.close()
      process.exit()
    }),
  )
