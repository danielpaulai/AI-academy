import { createHash, timingSafeEqual } from 'node:crypto'

export function validSignature(fields, secret) {
  if (
    !secret ||
    !/^[a-f\d]{128}$/i.test(fields.sha_sign ?? '') ||
    Object.values(fields).some((v) => typeof v !== 'string')
  )
    return false
  const digest = createHash('sha512')
  for (const key of Object.keys(fields).sort()) {
    if (key !== 'sha_sign' && fields[key] !== '')
      digest.update(`${key}=${fields[key]}${secret}`)
  }
  return timingSafeEqual(digest.digest(), Buffer.from(fields.sha_sign, 'hex'))
}

export function httpsUrl(value) {
  if (!value) return null
  try {
    const url = new URL(value)
    return url.protocol === 'https:' ? url.href : null
  } catch {
    return null
  }
}

export async function fetchPurchase(order, key) {
  const response = await fetch(
    'https://www.digistore24.com/api/call/getPurchase/format/json',
    {
      method: 'POST',
      headers: { 'X-DS-API-KEY': key },
      body: new URLSearchParams({ purchase_id: order }),
      signal: AbortSignal.timeout(8000),
    },
  )
  const payload = await response.json()
  if (!response.ok || payload.result !== 'success' || !payload.data)
    throw new Error('Purchase lookup failed')
  return payload.data
}

export async function welcome(email, order, env) {
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    signal: AbortSignal.timeout(8000),
    headers: {
      Authorization: `Bearer ${env.RESEND_API_KEY}`,
      'Content-Type': 'application/json',
      'Idempotency-Key': `academy-welcome-${order}`,
    },
    body: JSON.stringify({
      from: env.RESEND_FROM,
      to: [email],
      subject: 'Your AI Academy membership',
      text: `Welcome to AI Academy. Open ${env.APP_URL} and sign in with this email address to access your workshops and courses. Your receipts and membership controls are available under Membership.`,
    }),
  })
  if (!response.ok) throw new Error('Welcome email delivery failed')
}

const events = new Set([
  'on_payment',
  'on_payment_subscription_signup',
  'on_rebill_resumed',
  'on_refund',
  'on_chargeback',
  'on_payment_missed',
  'on_rebill_cancelled',
  'last_paid_day',
  'payment_denial',
])
export function billingHandler({
  db,
  env,
  purchase = fetchPurchase,
  sendWelcome = welcome,
}) {
  return async (req, res) => {
    const fields = req.body ?? {}
    if (!validSignature(fields, env.DIGISTORE_IPN_SECRET))
      return res.status(403).send('Invalid signature')
    if (fields.event === 'connection_test') return res.send('OK')
    if (
      fields.product_id !== env.DIGISTORE_PRODUCT_ID ||
      fields.api_mode !== (env.DIGISTORE_MODE || 'live') ||
      !events.has(fields.event)
    )
      return res.send('OK')
    const id = fields.order_id
    if (!id || id.length > 100) return res.status(400).send('Invalid order')
    const order = await db.transaction(async (tx) => {
      // Serialize provider reads for the same order, including simultaneous first deliveries.
      const lock = await tx.query(
        `insert into academy.orders(order_id,email,status) values($1,'','pending')
        on conflict(order_id) do update set order_id=excluded.order_id returning *`,
        [id],
      )
      const prior = lock.rows[0]
      const seen = await tx.query(
        'insert into academy.deliveries(signature) values($1) on conflict do nothing returning signature',
        [fields.sha_sign.toUpperCase()],
      )
      if (!seen.rows.length) return prior
      const p = await purchase(id, env.DIGISTORE_API_KEY)
      const product = String(p.product_id ?? p.items?.[0]?.product_id ?? '')
      const email = String(p.buyer?.email ?? p.email ?? p.buyer_email ?? '')
        .trim()
        .toLowerCase()
      if (
        String(p.id ?? p.purchase_id) !== id ||
        product !== env.DIGISTORE_PRODUCT_ID ||
        p.billing_type !== 'subscription' ||
        !email.includes('@')
      )
        throw new Error('Purchase identity mismatch')
      // Use the current purchase status even when a delayed payment notification arrives.
      let status = 'inactive'
      const endDay = p.next_payment_at || fields.next_payment_at
      const date = /^\d{4}-\d{2}-\d{2}$/.test(endDay ?? '') ? endDay : null
      const until = date ? `${date}T00:00:00Z` : prior.access_until
      const revoked = [
        'on_refund',
        'on_chargeback',
        'on_rebill_cancelled',
        'last_paid_day',
        'on_payment_missed',
        'payment_denial',
      ].includes(fields.event)
      if (
        !revoked &&
        p.billing_status === 'paying' &&
        p.is_canceled_now !== 'Y'
      ) {
        if (!until) throw new Error('Purchase has no access period')
        status =
          Number(fields.first_amount) === 0 &&
          !p.transaction_list?.some(
            (t) => t.type === 'payment' && Number(t.amount) > 0,
          ) &&
          !(Number(fields.transaction_amount) > 0)
            ? 'trial'
            : 'active'
      }
      const result = await tx.query(
        `update academy.orders set email=$2,status=$3,access_until=$4,
        manage_url=$5,invoice_url=$6 where order_id=$1 returning *`,
        [
          id,
          email,
          status,
          until,
          httpsUrl(
            p.rebilling_stop_url ||
              p.support_url ||
              fields.support_url ||
              p.receipt_url,
          ),
          httpsUrl(p.invoice_url || p.receipt_url),
        ],
      )
      return result.rows[0]
    })
    if (
      !order.welcomed &&
      ['active', 'trial'].includes(order.status) &&
      new Date(order.access_until) > new Date()
    ) {
      await sendWelcome(order.email, id, env)
      await db.query(
        'update academy.orders set welcomed=true where order_id=$1',
        [id],
      )
    }
    res.send('OK')
  }
}
