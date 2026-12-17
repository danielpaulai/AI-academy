// Exercise the real auth client and Academy API using an isolated OTP provider fixture.
import { chromium } from 'playwright'
import express from 'express'
import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import { connectDatabase } from '../server/database.mjs'
import { createApi } from '../server/api.mjs'
const db = await connectDatabase({ demo: true })
const user = {
  id: 'f8a8b8ba-8984-4a21-8f66-a6be57c259b2',
  aud: 'authenticated',
  role: 'authenticated',
  email: 'staff@example.org',
  email_confirmed_at: new Date().toISOString(),
  app_metadata: { academy_admin: true },
  user_metadata: {},
}
const encoded = (x) => Buffer.from(JSON.stringify(x)).toString('base64url')
const access = `${encoded({ alg: 'HS256', typ: 'JWT' })}.${encoded({ sub: user.id, role: 'authenticated', exp: Math.floor(Date.now() / 1000) + 3600 })}.fixture`
const app = express()
let otp = false
app.post('/auth/v1/otp', express.json(), (req, res) => {
  otp = req.body.email === user.email
  res.json({})
})
app.post('/auth/v1/verify', express.json(), (req, res) => {
  if (!otp || req.body.token !== '123456') return res.sendStatus(400)
  res.json({
    access_token: access,
    token_type: 'bearer',
    expires_in: 3600,
    refresh_token: 'fixture-refresh',
    user,
  })
})
app.get('/auth/v1/user', (_req, res) => res.json(user))
app.post('/auth/v1/logout', (_req, res) => res.sendStatus(204))
const http = await new Promise((r) => {
  const s = app.listen(0, '127.0.0.1', () => r(s))
})
const origin = `http://127.0.0.1:${http.address().port}`
app.use(
  '/api',
  createApi({
    db,
    env: { SUPABASE_URL: origin, SUPABASE_PUBLISHABLE_KEY: 'fixture' },
    auth: {
      getUser: async (token) => ({
        data: { user: token === access ? user : null },
      }),
    },
  }),
)
app.use(express.static(resolve('dist')))
app.get('/{*path}', (_req, res) => res.sendFile(resolve('dist/index.html')))
const browser = await chromium.launch({
  channel: process.env.ACADEMY_BROWSER_CHANNEL,
  headless: true,
})
try {
  const page = await browser.newPage()
  await page.goto(origin + '/staff')
  await page.getByLabel('Email address').fill(user.email)
  await page.getByRole('button', { name: 'Send sign-in code' }).click()
  await page.getByLabel('Sign-in code').fill('123456')
  await page.getByRole('button', { name: 'Sign in', exact: true }).click()
  await page.getByRole('heading', { name: 'Academy staff' }).waitFor()
  const editor = page
    .locator('form')
    .filter({
      has: page.getByRole('button', { name: 'Save lesson', exact: true }),
    })
  await editor.getByLabel('title', { exact: true }).fill('Practice lesson')
  await editor
    .getByLabel('summary', { exact: true })
    .fill('A private team upload.')
  await editor.getByLabel('Video URL').fill('https://example.org/lesson.mp4')
  await editor.getByLabel('Published').check()
  await editor.getByRole('button', { name: 'Save lesson' }).click()
  await page.getByText('Lesson published', { exact: true }).waitFor()
  await page.getByRole('link', { name: 'Course hub', exact: true }).click()
  await page.getByRole('heading', { name: 'Practice lesson' }).waitFor()
  await page.getByRole('link', { name: 'Membership', exact: true }).click()
  await page.getByRole('button', { name: 'Sign out' }).click()
  await page.getByLabel('Email address').waitFor()
  assert.ok(otp)
  console.log(
    'OTP sign-in, staff publishing, member catalog and sign-out passed with the local provider fixture.',
  )
} finally {
  await browser.close()
  await new Promise((r) => http.close(r))
  await db.close()
}
