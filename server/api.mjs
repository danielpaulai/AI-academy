import express from 'express'
import { randomUUID } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { resources, challenge } from './curriculum.mjs'
import { billingHandler, httpsUrl } from './billing.mjs'

export function createApi({ db, demo, env, auth, billing }) {
  const api = express.Router()
  api.use((_req, res, next) => {
    res.set('Cache-Control', 'private, no-store')
    next()
  })
  api.get('/config', (_req, res) =>
    res.json({
      demo,
      url: demo ? '' : env.SUPABASE_URL,
      key: demo ? '' : env.SUPABASE_PUBLISHABLE_KEY,
      checkout: demo ? null : httpsUrl(env.DIGISTORE_CHECKOUT_URL),
    }),
  )
  if (!demo) {
    api.get('/billing/digistore', (_req, res) => res.send('OK'))
    api.post(
      '/billing/digistore',
      express.urlencoded({ extended: false, limit: '64kb' }),
      billingHandler({ db, env, ...billing }),
    )
  }
  api.use(express.json({ limit: '24kb' }))
  api.use(async (req, res, next) => {
    if (demo) {
      const cookie = (req.headers.cookie ?? '').match(
        /(?:^|; )academy_demo=([a-f0-9-]{36})(?:;|$)/,
      )?.[1]
      const id = cookie || randomUUID()
      if (!cookie)
        res.cookie('academy_demo', id, {
          httpOnly: true,
          sameSite: 'strict',
          maxAge: 60 * 86400000,
        })
      req.member = {
        id,
        email: '',
        admin: false,
        allowed: true,
        status: 'Preview',
      }
    } else {
      const token = req.headers.authorization?.match(/^Bearer (.+)$/)?.[1]
      if (!token) return res.status(401).json({ error: 'Please sign in.' })
      const { data, error } = await auth.getUser(token)
      const user = data?.user
      if (error || !user?.email_confirmed_at || !user.email)
        return res.status(401).json({ error: 'Sign in again to continue.' })
      const email = user.email.toLowerCase()
      const orders = await db.query(
        `select status,access_until,manage_url,invoice_url,
        (status in ('trial','active') and access_until>now()) as allowed from academy.orders where email=$1
        order by (status in ('trial','active') and access_until>now()) desc nulls last,access_until desc nulls last limit 1`,
        [email],
      )
      const o = orders.rows[0]
      const admin = user.app_metadata?.academy_admin === true
      req.member = {
        id: user.id,
        email,
        admin,
        allowed: admin || !!o?.allowed,
        status: o?.allowed ? o.status : 'inactive',
        until: o?.access_until,
        manage: o?.manage_url,
        invoice: o?.invoice_url,
      }
    }
    next()
  })
  api.get('/member', (req, res) => res.json(req.member))
  api.use((req, res, next) =>
    req.member.allowed
      ? next()
      : res.status(403).json({ error: 'An active membership is required.' }),
  )
  api.get('/workspace', async (req, res) => {
    const [sessions, state, lessons] = await Promise.all([
      db.query('select * from academy.sessions order by starts_at'),
      db.query(
        'select resource_id,saved,completed,draft from academy.progress where member_id=$1',
        [req.member.id],
      ),
      db.query(
        'select * from academy.lessons where published order by sequence,id',
      ),
    ])
    const library = lessons.rows.map((row) => ({
      id: row.id,
      title: row.title,
      summary: row.summary,
      kind: 'Video lesson',
      duration: `${row.minutes} min`,
      art: 0,
      body: [],
      replay: row.video_url,
    }))
    res.json({
      member: req.member,
      resources: [...resources, ...library],
      challenge,
      sessions: sessions.rows,
      progress: state.rows,
    })
  })
  api.get('/media/task-brief.mp4', (_req, res) =>
    res.sendFile(
      fileURLToPath(new URL('../media/task-brief.mp4', import.meta.url)),
    ),
  )
  api.put('/progress/:id', async (req, res) => {
    const id = req.params.id
    const known =
      resources.some((r) => r.id === id) ||
      (id.startsWith('lesson-') &&
        (
          await db.query(
            'select 1 from academy.lessons where id=$1 and published',
            [id],
          )
        ).rows.length) ||
      (id.startsWith('replay-') &&
        (
          await db.query(
            'select 1 from academy.sessions where id=$1 and replay_url is not null',
            [id.slice(7)],
          )
        ).rows.length)
    if (!known) return res.status(404).json({ error: 'Resource not found.' })
    const entries = Object.entries(req.body ?? {})
    if (entries.length !== 1)
      return res.status(400).json({ error: 'Update one field at a time.' })
    const [field, value] = entries[0]
    const valid =
      field === 'draft'
        ? typeof value === 'string' && value.length <= 10000
        : ['saved', 'completed'].includes(field) && typeof value === 'boolean'
    if (!valid)
      return res.status(400).json({ error: 'Invalid progress update.' })
    const result = await db.query(
      `insert into academy.progress(member_id,resource_id,${field}) values($1,$2,$3)
      on conflict(member_id,resource_id) do update set ${field}=excluded.${field} returning resource_id,saved,completed,draft`,
      [req.member.id, id, value],
    )
    res.json(result.rows[0])
  })
  api.use('/admin', (req, res, next) =>
    req.member.admin
      ? next()
      : res.status(403).json({ error: 'Staff access required.' }),
  )
  api.get('/admin/lessons', async (_req, res) =>
    res.json(
      (await db.query('select * from academy.lessons order by sequence,id'))
        .rows,
    ),
  )
  api.put('/admin/lessons/:id', async (req, res) => {
    const { title, summary, video_url, minutes, sequence, published } =
      req.body ?? {}
    if (
      !/^lesson-[\w-]{1,75}$/.test(req.params.id) ||
      ![title, summary].every(
        (s) => typeof s === 'string' && s.trim().length && s.length <= 3000,
      ) ||
      !httpsUrl(video_url) ||
      !Number.isInteger(minutes) ||
      minutes < 1 ||
      minutes > 600 ||
      !Number.isSafeInteger(sequence) ||
      Math.abs(sequence) > 100000 ||
      typeof published !== 'boolean'
    )
      return res
        .status(400)
        .json({ error: 'Check the lesson details and video URL.' })
    const result = await db.query(
      `insert into academy.lessons(id,title,summary,video_url,minutes,sequence,published) values($1,$2,$3,$4,$5,$6,$7) on conflict(id) do update set title=excluded.title,summary=excluded.summary,video_url=excluded.video_url,minutes=excluded.minutes,sequence=excluded.sequence,published=excluded.published returning *`,
      [
        req.params.id,
        title.trim(),
        summary.trim(),
        httpsUrl(video_url),
        minutes,
        sequence,
        published,
      ],
    )
    res.json(result.rows[0])
  })
  api.get('/admin/members', async (_req, res) => {
    const result = await db.query(
      `select email,status,access_until from academy.orders where email<>'' order by email,access_until desc nulls last`,
    )
    res.json(result.rows)
  })
  api.put('/admin/sessions/:id', async (req, res) => {
    const {
      title,
      kind,
      starts_at,
      minutes,
      description,
      host,
      join_url,
      replay_url,
      tentative,
    } = req.body ?? {}
    const id = req.params.id
    if (
      !/^[\w-]{1,80}$/.test(id) ||
      ![title, description, host].every(
        (t) => typeof t === 'string' && t.trim().length && t.length < 3000,
      ) ||
      !['Workshop', 'Office hours'].includes(kind) ||
      !Number.isInteger(minutes) ||
      minutes < 1 ||
      minutes > 600 ||
      !Number.isFinite(Date.parse(starts_at)) ||
      typeof tentative !== 'boolean' ||
      [join_url, replay_url].some((u) => u && !httpsUrl(u))
    )
      return res
        .status(400)
        .json({ error: 'Check the session details and use HTTPS links.' })
    const result = await db.query(
      `insert into academy.sessions(id,title,kind,starts_at,minutes,description,host,join_url,replay_url,tentative) values($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
      on conflict(id) do update set title=excluded.title,kind=excluded.kind,starts_at=excluded.starts_at,minutes=excluded.minutes,description=excluded.description,host=excluded.host,join_url=excluded.join_url,replay_url=excluded.replay_url,tentative=excluded.tentative returning *`,
      [
        id,
        title.trim(),
        kind,
        starts_at,
        minutes,
        description.trim(),
        host.trim(),
        httpsUrl(join_url),
        httpsUrl(replay_url),
        tentative,
      ],
    )
    res.json(result.rows[0])
  })
  api.use((_req, res) => res.status(404).json({ error: 'Page not found.' }))
  return api
}
