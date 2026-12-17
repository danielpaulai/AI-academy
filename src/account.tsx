import { useEffect, useState } from 'react'
import {
  ArrowRight,
  ArrowUpRight,
  CalendarPlus,
  Check,
  LockKeyhole,
  LogOut,
} from 'lucide-react'
import {
  api,
  connect,
  date,
  type Config,
  type Member,
  type Session,
  type Workspace,
} from './model'
import { Heading } from './learning'
export function SignIn({ config }: { config: Config }) {
  const [email, setEmail] = useState(''),
    [code, setCode] = useState(''),
    [sent, setSent] = useState(false),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState('')
  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    setMessage('')
    try {
      const client = await connect(config)
      if (!client) throw Error('Sign-in is unavailable.')
      const { error } = sent
        ? await client.auth.verifyOtp({
            email: email.trim(),
            token: code.trim(),
            type: 'email',
          })
        : await client.auth.signInWithOtp({ email: email.trim() })
      if (error) throw error
      setSent(true)
    } catch (e) {
      setMessage((e as Error).message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <main className="sign-screen">
      <div className="login-art" />
      <div className="sign-card">
        <img src="/academy.svg" width="42" height="42" alt="AI Academy" />
        <Heading
          title={sent ? 'Check your email' : 'Welcome to AI Academy'}
          sub={
            sent
              ? `Enter the sign-in code we sent to ${email}.`
              : 'Sign in with the email you used for your membership.'
          }
        />
        <form onSubmit={submit}>
          <label>
            {sent ? 'Sign-in code' : 'Email address'}
            <input
              type={sent ? 'text' : 'email'}
              autoComplete={sent ? 'one-time-code' : 'email'}
              inputMode={sent ? 'numeric' : 'email'}
              required
              value={sent ? code : email}
              onChange={(e) =>
                sent ? setCode(e.target.value) : setEmail(e.target.value)
              }
            />
          </label>
          <button className="btn primary" disabled={busy}>
            {busy ? 'Please wait…' : sent ? 'Sign in' : 'Send sign-in code'}
            <ArrowRight size={16} />
          </button>
          {sent && (
            <button
              type="button"
              className="text-link"
              onClick={() => {
                setSent(false)
                setCode('')
                setMessage('')
              }}
            >
              Use another email or request a new code
            </button>
          )}
          {message && <p role="alert">{message}</p>}
        </form>
        {config.checkout && (
          <p>
            New to the Academy? <a href={config.checkout}>View membership</a>
          </p>
        )}
      </div>
    </main>
  )
}
export function Account({
  member: m,
  config,
  logout,
}: {
  member: Member
  config: Config
  logout: () => void
}) {
  return (
    <>
      <Heading
        title="Membership"
        sub="Your Academy access and billing details."
      />
      <div className="panel reading account">
        <span className="section-label">
          <LockKeyhole size={15} /> Member access
        </span>
        <h2>AI Academy membership</h2>
        <p>
          Live workshops, office hours, monthly challenges, and the course
          library.
        </p>
        <dl>
          <div>
            <dt>Access</dt>
            <dd>
              {config.demo
                ? 'Local preview'
                : m.admin
                  ? 'Academy staff'
                  : m.status}
            </dd>
          </div>
          {m.email && (
            <div>
              <dt>Email</dt>
              <dd>{m.email}</dd>
            </div>
          )}
          <div>
            <dt>Monthly membership</dt>
            <dd>$49 / month</dd>
          </div>
          {m.until && (
            <div>
              <dt>Current period ends</dt>
              <dd>
                {date(m.until, {
                  day: 'numeric',
                  month: 'long',
                  year: 'numeric',
                })}
              </dd>
            </div>
          )}
        </dl>
        {config.demo ? (
          <p className="hint">
            Your preview progress is saved in this browser’s workspace. Billing
            is off.
          </p>
        ) : (
          <div className="actions">
            {m.manage && (
              <a
                className="btn"
                href={m.manage}
                target="_blank"
                rel="noreferrer"
              >
                Manage subscription <ArrowUpRight size={15} />
              </a>
            )}
            {m.invoice && (
              <a
                className="btn"
                href={m.invoice}
                target="_blank"
                rel="noreferrer"
              >
                View receipt <ArrowUpRight size={15} />
              </a>
            )}
            {!m.allowed && config.checkout && (
              <a className="btn primary" href={config.checkout}>
                View membership offer <ArrowRight size={15} />
              </a>
            )}
            <button className="btn" onClick={logout}>
              <LogOut size={15} /> Sign out
            </button>
          </div>
        )}
      </div>
    </>
  )
}
const blank = (): Session => ({
  id: crypto.randomUUID(),
  title: '',
  description: '',
  host: '',
  kind: 'Workshop',
  starts_at: new Date().toISOString(),
  minutes: 90,
  tentative: false,
  join_url: '',
  replay_url: '',
})
function localInput(date: string) {
  const d = new Date(date)
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16)
}
export function Staff({
  w,
  refresh,
  notify,
}: {
  w: Workspace
  refresh: () => Promise<void>
  notify: (msg: string) => void
}) {
  const [s, setS] = useState<Session>(w.sessions[0] || blank()),
    [members, setMembers] = useState<
      { email: string; status: string; access_until: string }[]
    >([]),
    [busy, setBusy] = useState(false),
    [fail, setFail] = useState('')
  useEffect(() => {
    api<typeof members>('/api/admin/members')
      .then(setMembers)
      .catch((e) => setFail(e.message))
  }, [])
  function update(key: keyof Session, v: string | number | boolean) {
    setS((x) => ({ ...x, [key]: v }))
  }
  async function save(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    try {
      const item = await api<Session>(`/api/admin/sessions/${s.id}`, {
        method: 'PUT',
        body: JSON.stringify(s),
      })
      await refresh()
      setS(item)
      notify('Session published')
    } catch (e) {
      notify((e as Error).message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <>
      <Heading
        title="Academy staff"
        sub="Publish workshops and replays, and check membership access."
      />
      <div className="panel reading">
        <div className="section-title compact">
          <h2>Session editor</h2>
          <button className="btn" onClick={() => setS(blank())}>
            <CalendarPlus size={16} /> New session
          </button>
        </div>
        <label>
          Choose session
          <select
            value={s.id}
            onChange={(e) =>
              setS(w.sessions.find((x) => x.id === e.target.value)!)
            }
          >
            {!w.sessions.some((x) => x.id === s.id) && (
              <option value={s.id}>New session</option>
            )}
            {w.sessions.map((x) => (
              <option key={x.id} value={x.id}>
                {x.title}
              </option>
            ))}
          </select>
        </label>
        <form onSubmit={save} className="staff-form">
          {(['title', 'host', 'description'] as const).map((k) => (
            <label key={k}>
              {k}
              <input
                value={s[k]}
                required
                onChange={(e) => update(k, e.target.value)}
              />
            </label>
          ))}
          <label>
            Type
            <select
              value={s.kind}
              onChange={(e) => update('kind', e.target.value)}
            >
              <option>Workshop</option>
              <option>Office hours</option>
            </select>
          </label>
          <label>
            Start ({Intl.DateTimeFormat().resolvedOptions().timeZone})
            <input
              type="datetime-local"
              required
              value={s.starts_at ? localInput(s.starts_at) : ''}
              onChange={(e) =>
                update(
                  'starts_at',
                  e.target.value ? new Date(e.target.value).toISOString() : '',
                )
              }
            />
          </label>
          <label>
            Minutes
            <input
              type="number"
              min="1"
              max="600"
              value={s.minutes}
              onChange={(e) => update('minutes', Number(e.target.value))}
            />
          </label>
          <label>
            Join URL
            <input
              type="url"
              value={s.join_url || ''}
              onChange={(e) => update('join_url', e.target.value)}
            />
          </label>
          <label>
            Replay URL
            <input
              type="url"
              value={s.replay_url || ''}
              onChange={(e) => update('replay_url', e.target.value)}
            />
          </label>
          <label className="inline-check">
            <input
              type="checkbox"
              checked={s.tentative}
              onChange={(e) => update('tentative', e.target.checked)}
            />{' '}
            Tentative session
          </label>
          <button className="btn primary" disabled={busy}>
            <Check size={16} />
            {busy ? 'Publishing…' : 'Publish session'}
          </button>
        </form>
      </div>
      <LessonEditor notify={notify} refresh={refresh} />
      <div className="section-title">
        <h2>Membership records</h2>
      </div>
      <div className="panel reading">
        {fail ? (
          <p role="alert">{fail}</p>
        ) : members.length ? (
          <ul>
            {members.map((m, i) => (
              <li key={i}>
                {m.email} · {m.status}
                {m.access_until
                  ? ` · ${date(m.access_until, { dateStyle: 'medium' })}`
                  : ''}
              </li>
            ))}
          </ul>
        ) : (
          <p>No billing records yet.</p>
        )}
      </div>
    </>
  )
}
type LessonEdit = {
  id: string
  title: string
  summary: string
  video_url: string
  minutes: number
  sequence: number
  published: boolean
}
function blankLesson(): LessonEdit {
  return {
    id: `lesson-${crypto.randomUUID()}`,
    title: '',
    summary: '',
    video_url: '',
    minutes: 5,
    sequence: 0,
    published: false,
  }
}
function LessonEditor({
  notify,
  refresh,
}: {
  notify: (msg: string) => void
  refresh: () => Promise<void>
}) {
  const [items, setItems] = useState<LessonEdit[]>([]),
    [lesson, setLesson] = useState<LessonEdit>(blankLesson),
    [busy, setBusy] = useState(false)
  useEffect(() => {
    api<LessonEdit[]>('/api/admin/lessons')
      .then(setItems)
      .catch((e) => notify(e.message))
  }, [notify])
  async function save(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    try {
      const item = await api<LessonEdit>(`/api/admin/lessons/${lesson.id}`, {
        method: 'PUT',
        body: JSON.stringify(lesson),
      })
      setItems((old) => [...old.filter((x) => x.id !== item.id), item])
      await refresh()
      notify(item.published ? 'Lesson published' : 'Draft saved')
    } catch (e) {
      notify((e as Error).message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <>
      <div className="section-title">
        <h2>Course lessons</h2>
        <button className="btn" onClick={() => setLesson(blankLesson())}>
          New lesson
        </button>
      </div>
      <div className="panel reading">
        <label>
          Choose lesson
          <select
            value={lesson.id}
            onChange={(e) =>
              setLesson(items.find((x) => x.id === e.target.value)!)
            }
          >
            {!items.some((x) => x.id === lesson.id) && (
              <option value={lesson.id}>New lesson</option>
            )}
            {items.map((x) => (
              <option key={x.id} value={x.id}>
                {x.title}
                {x.published ? '' : ' (draft)'}
              </option>
            ))}
          </select>
        </label>
        <form className="staff-form" onSubmit={save}>
          {(
            ['title', 'summary', 'video_url', 'minutes', 'sequence'] as const
          ).map((k) => (
            <label key={k}>
              {k === 'video_url' ? 'Video URL' : k}
              <input
                required
                type={
                  k === 'minutes' || k === 'sequence'
                    ? 'number'
                    : k === 'video_url'
                      ? 'url'
                      : 'text'
                }
                value={lesson[k]}
                onChange={(e) =>
                  setLesson((old) => ({
                    ...old,
                    [k]:
                      k === 'minutes' || k === 'sequence'
                        ? Number(e.target.value)
                        : e.target.value,
                  }))
                }
              />
            </label>
          ))}
          <label className="inline-check">
            <input
              type="checkbox"
              checked={lesson.published}
              onChange={(e) =>
                setLesson({ ...lesson, published: e.target.checked })
              }
            />{' '}
            Published
          </label>
          <button className="btn primary" disabled={busy}>
            Save lesson
          </button>
        </form>
      </div>
    </>
  )
}
