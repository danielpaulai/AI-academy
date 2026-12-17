import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import express from 'express'
import { connectDatabase } from '../server/database.mjs'
import { createApi } from '../server/api.mjs'
import { validSignature } from '../server/billing.mjs'

let db,
  http,
  origin,
  providerStatus,
  welcomes = 0
const env = {
  DIGISTORE_PRODUCT_ID: 'academy',
  DIGISTORE_IPN_SECRET: 'fixture-secret',
  DIGISTORE_MODE: 'test',
}
const future = '2099-01-19'
const user = {
  id: 'member-1',
  email: 'MEMBER@example.org',
  email_confirmed_at: '2026-01-01',
  app_metadata: {},
}
const auth = {
  getUser: async (token) => ({
    data: {
      user:
        token === 'member'
          ? user
          : token === 'staff'
            ? {
                ...user,
                id: 'staff',
                email: 'staff@example.org',
                app_metadata: { academy_admin: true },
              }
            : token === 'stranger'
              ? { ...user, id: 'stranger', email: 'other@example.org' }
              : null,
    },
  }),
}
const order = {
  id: 'order1',
  billing_type: 'subscription',
  product_id: 'academy',
  buyer: { email: user.email },
  next_payment_at: future,
  receipt_url: 'https://example.org/receipt',
}
const json = (token, method = 'GET', body) => ({
  method,
  headers: {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
  },
  body: body ? JSON.stringify(body) : undefined,
})
const call = (path, options) => fetch(origin + '/api' + path, options)
function signed(data) {
  let fields = {
    event: 'on_payment',
    product_id: 'academy',
    order_id: 'order1',
    api_mode: 'test',
    first_amount: '0',
    ...data,
  }
  const hash = createHash('sha512')
  for (const key of Object.keys(fields).sort())
    if (fields[key] !== '')
      hash.update(`${key}=${fields[key]}${env.DIGISTORE_IPN_SECRET}`)
  return { ...fields, sha_sign: hash.digest('hex') }
}
const post = (fields) =>
  call('/billing/digistore', {
    method: 'POST',
    body: new URLSearchParams(fields),
  })
before(async () => {
  db = await connectDatabase({ demo: true })
  const app = express()
  app.use(
    '/api',
    createApi({
      db,
      env,
      demo: false,
      auth,
      billing: {
        purchase: async () => ({ ...order, billing_status: providerStatus }),
        sendWelcome: async () => {
          welcomes++
        },
      },
    }),
  )
  http = await new Promise((r) => {
    const s = app.listen(0, '127.0.0.1', () => r(s))
  })
  origin = `http://127.0.0.1:${http.address().port}`
})
after(async () => {
  await new Promise((r) => http.close(r))
  await db.close()
})
// Reference vector from Digistore24's public ds24-appkit IPN fixtures.
test('provider signature matches the original-case Digistore24 reference vector', () => {
  const fields = {
    product_id: '42',
    order_id: 'ORD-1',
    note: '',
    sha_sign:
      '9A23DE2603A33D17D935908580B5DB90C452DE8E68556E2A4AD96F1C3EC3BFD2EE3AE47B819B96286812224FBCED943D0ACF48C8C20CA57570E2263B6ABAF099',
  }
  assert.equal(validSignature(fields, 's3cret-passphrase'), true)
  assert.equal(
    validSignature({ ...fields, product_id: '41' }, 's3cret-passphrase'),
    false,
  )
})
test('member lifecycle, independent workspaces, publication and payment retries', async () => {
  assert.equal((await call('/workspace')).status, 401)
  assert.equal((await call('/workspace', json('member'))).status, 403)
  assert.equal(
    (await post({ ...signed({}), sha_sign: '0'.repeat(128) })).status,
    403,
  )
  assert.equal((await post(signed({ product_id: 'other' }))).status, 200)
  assert.equal((await post(signed({ api_mode: 'live' }))).status, 200)
  assert.equal((await call('/workspace', json('member'))).status, 403)
  providerStatus = 'paying'
  const signup = signed({ event: 'on_payment_subscription_signup' })
  assert.equal((await post(signup)).status, 200)
  assert.equal((await post(signup)).status, 200)
  assert.equal(welcomes, 1)
  let w = await (await call('/workspace', json('member'))).json()
  assert.equal(w.member.status, 'trial')
  assert.equal(w.sessions.length, 2)
  assert.equal(
    (
      await call(
        '/progress/task-brief',
        json('member', 'PUT', { completed: true }),
      )
    ).status,
    200,
  )
  assert.equal(
    (await call('/progress/task-brief', json('member', 'PUT', { saved: true })))
      .status,
    200,
  )
  w = await (await call('/workspace', json('member'))).json()
  assert.equal(w.progress[0].completed, true)
  assert.equal(w.progress[0].saved, true)
  assert.equal((await call('/workspace', json('stranger'))).status, 403)
  assert.equal((await call('/admin/members', json('member'))).status, 403)
  assert.equal((await call('/admin/members', json('staff'))).status, 200)
  assert.equal(
    (await (await call('/workspace', json('staff'))).json()).progress.length,
    0,
  )
  const session = {
    ...w.sessions[0],
    replay_url: 'https://example.org/video.mp4',
  }
  assert.equal(
    (await call('/admin/sessions/' + session.id, json('staff', 'PUT', session)))
      .status,
    200,
  )
  const lesson = {
    title: 'New video',
    summary: 'A worked example.',
    minutes: 3,
    video_url: 'https://example.org/lesson.mp4',
    sequence: 1,
    published: false,
  }
  const updateLesson = (l) =>
    call('/admin/lessons/lesson-new', json('staff', 'PUT', l))
  assert.equal((await updateLesson(lesson)).status, 200)
  let data = await (await call('/workspace', json('member'))).json()
  assert.equal(
    data.resources.some((r) => r.id === 'lesson-new'),
    false,
  )
  assert.equal(data.sessions[0].replay_url, session.replay_url)
  assert.equal((await updateLesson({ ...lesson, published: true })).status, 200)
  data = await (await call('/workspace', json('member'))).json()
  assert.equal(data.resources.at(-1).title, 'New video')
  const paid = signed({ transaction_amount: '49', transaction_id: 'p1' })
  assert.equal((await post(paid)).status, 200)
  assert.equal(
    (await (await call('/member', json('member'))).json()).status,
    'active',
  )
  providerStatus = 'aborted'
  assert.equal(
    (await post(signed({ event: 'on_rebill_cancelled' }))).status,
    200,
  )
  assert.equal((await post(paid)).status, 200)
  assert.equal(
    (await post(signed({ transaction_id: 'delayed-payment' }))).status,
    200,
  )
  assert.equal((await call('/workspace', json('member'))).status, 403)
  assert.equal(
    (await call('/media/task-brief.mp4', json('member'))).status,
    403,
  )
  await db.query(
    "update academy.orders set status='active',access_until=now()-interval '1 minute'",
  )
  assert.equal(
    (
      await call(
        '/progress/task-brief',
        json('member', 'PUT', { saved: false }),
      )
    ).status,
    403,
  )
})
