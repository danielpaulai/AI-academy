import { useState, useEffect } from 'react'
import {
  ArrowDownToLine,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Bookmark,
  BookOpen,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronRight,
  CirclePlay,
  Clock3,
  Copy,
  FileText,
  Flag,
  Layers3,
  Play,
  Search,
  Video,
} from 'lucide-react'
import {
  calendarLink,
  catalog,
  date,
  request,
  upcoming,
  type Change,
  type Resource,
  type Session,
  type Workspace,
} from './model'
export const art = (r: Resource) => `/art/study-${r.art}.webp`
export function Heading({ title, sub }: { title: string; sub?: string }) {
  return (
    <header className="intro">
      <h1>{title}</h1>
      {sub && <p>{sub}</p>}
    </header>
  )
}
export function Empty({
  title,
  children,
}: {
  title: string
  children: React.ReactNode
}) {
  return (
    <div className="empty">
      <BookOpen size={24} />
      <h3>{title}</h3>
      <p>{children}</p>
    </div>
  )
}
function Card({ r, w, change }: { r: Resource; w: Workspace; change: Change }) {
  const state = w.progress.find((x) => x.resource_id === r.id),
    Icon =
      r.kind === 'Template'
        ? Layers3
        : r.kind === 'Field guide'
          ? FileText
          : CirclePlay
  return (
    <article className="resource-card">
      <a
        className="resource-photo"
        href={`/videos/${r.id}`}
        aria-label={`Open ${r.title}`}
      >
        <img src={art(r)} alt="" />
        <span className="type-pill">
          <Icon size={13} />
          {r.kind}
        </span>
      </a>
      <button
        type="button"
        className={`save ${state?.saved ? 'selected' : ''}`}
        aria-pressed={!!state?.saved}
        aria-label={`${state?.saved ? 'Unsave' : 'Save'} ${r.title}`}
        onClick={() => change(r.id, { saved: !state?.saved })}
      >
        <Bookmark size={16} fill={state?.saved ? 'currentColor' : 'none'} />
      </button>
      <div className="resource-copy">
        <a href={`/videos/${r.id}`}>
          <h3>{r.title}</h3>
        </a>
        <p>{r.summary}</p>
        <div className="resource-foot">
          <span>
            <Clock3 size={13} />
            {r.duration}
          </span>
          {state?.completed ? (
            <span className="complete">
              <Check size={14} />
              Complete
            </span>
          ) : (
            <a
              className="circle-link"
              href={`/videos/${r.id}`}
              aria-label={`View ${r.title}`}
            >
              <ArrowUpRight size={16} />
            </a>
          )}
        </div>
      </div>
    </article>
  )
}
export function ResourceGrid({
  items,
  w,
  change,
}: {
  items: Resource[]
  w: Workspace
  change: Change
}) {
  return (
    <div className="resource-grid">
      {items.map((r) => (
        <Card key={r.id} r={r} w={w} change={change} />
      ))}
    </div>
  )
}
export function AgendaRow({ s }: { s: Session }) {
  return (
    <a className="agenda-row" href={`/sessions/${s.id}`}>
      <div className="date-tile">
        <small>{date(s.starts_at, { month: 'short' })}</small>
        <b>{date(s.starts_at, { day: '2-digit' })}</b>
      </div>
      <div>
        <span className="session-kind">
          <i className={s.kind === 'Office hours' ? 'gold' : ''} />
          {s.kind}
          {s.tentative ? ' · Tentative' : ''}
        </span>
        <strong>{s.title}</strong>
        <small>
          {date(s.starts_at, { hour: '2-digit', minute: '2-digit' })} Helsinki ·{' '}
          {s.minutes} min
        </small>
      </div>
    </a>
  )
}
export function Dashboard({ w, change }: { w: Workspace; change: Change }) {
  const sessions = w.sessions.filter(upcoming).slice(0, 2)
  return (
    <>
      <Heading
        title="Your learning desk"
        sub="Pick up a skill, join a session, and put AI to work."
      />
      <div className="feature-grid">
        <section className="feature">
          <div className="feature-art" />
          <div className="feature-copy">
            <div className="feature-label">
              <Flag size={14} /> Monthly challenge
            </div>
            <h2>
              Build your first
              <br />
              <em>AI workflow.</em>
            </h2>
            <p>
              Turn one recurring task into a workflow you can use every week.
            </p>
            <a className="btn light" href="/challenges">
              Open challenge <ArrowRight size={16} />
            </a>
          </div>
        </section>
        <section className="agenda">
          <div className="section-label">
            <CalendarDays size={15} /> On the calendar
          </div>
          <h2>Coming up</h2>
          <div className="agenda-list">
            {sessions.map((s) => (
              <AgendaRow key={s.id} s={s} />
            ))}
            {!sessions.length && <p>New session dates will appear here.</p>}
          </div>
          <a className="text-link" href="/sessions">
            View schedule <ArrowRight size={14} />
          </a>
        </section>
      </div>
      <div className="section-title">
        <div>
          <h2>Learning library</h2>
          <p>
            Practical lessons, field guides, and tools for your next project.
          </p>
        </div>
        <a className="text-link" href="/videos">
          Explore course hub <ArrowRight size={15} />
        </a>
      </div>
      <ResourceGrid items={w.resources.slice(0, 3)} w={w} change={change} />
    </>
  )
}
export function Library({
  w,
  change,
  saved = false,
}: {
  w: Workspace
  change: Change
  saved?: boolean
}) {
  const [kind, setKind] = useState('All'),
    [query, setQuery] = useState('')
  const all = catalog(w).filter(
    (r) => !saved || w.progress.find((s) => s.resource_id === r.id)?.saved,
  )
  const results = all.filter(
    (r) =>
      (kind === 'All' || r.kind === kind) &&
      `${r.title} ${r.summary}`
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  )
  return (
    <>
      <Heading
        title={saved ? 'Saved resources' : 'Course hub'}
        sub={
          saved
            ? 'Your bookmarked lessons, guides, and templates.'
            : 'Work through the foundations at your own pace, then revisit the live sessions.'
        }
      />
      {!saved && (
        <div className="collection">
          <div>
            <span className="section-label">
              <Layers3 size={15} /> Learning path
            </span>
            <h2>AI foundations</h2>
          </div>
          <div>
            <span>
              {
                w.resources.filter(
                  (r) =>
                    w.progress.find((x) => x.resource_id === r.id)?.completed,
                ).length
              }{' '}
              of {w.resources.length} complete
            </span>
            <progress
              max={w.resources.length}
              value={
                w.resources.filter(
                  (r) =>
                    w.progress.find((x) => x.resource_id === r.id)?.completed,
                ).length
              }
            />
          </div>
        </div>
      )}
      <div className="filters">
        <div className="tab-bar" aria-label="Resource types">
          {['All', 'Video lesson', 'Field guide', 'Template', 'Replay'].map(
            (v) => (
              <button
                key={v}
                className={kind === v ? 'active' : ''}
                onClick={() => setKind(v)}
                aria-pressed={kind === v}
              >
                {
                  {
                    All: 'All resources',
                    'Video lesson': 'Lessons',
                    'Field guide': 'Guides',
                    Template: 'Templates',
                    Replay: 'Replays',
                  }[v]
                }
              </button>
            ),
          )}
        </div>
        <label className="search-box">
          <Search size={16} />
          <input
            aria-label="Search resources"
            placeholder="Search resources"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
      </div>
      {results.length ? (
        <ResourceGrid items={results} w={w} change={change} />
      ) : (
        <Empty
          title={
            kind === 'Replay' && !query
              ? 'Replays coming soon'
              : saved && !all.length
                ? 'Your reading shelf is ready'
                : 'No matching resources'
          }
        >
          {kind === 'Replay' && !query ? (
            'Recordings will appear here after the workshops.'
          ) : saved && !all.length ? (
            <a href="/videos">
              Browse the course hub and bookmark your first resource.
            </a>
          ) : (
            'Try another search or resource type.'
          )}
        </Empty>
      )}
    </>
  )
}
function LessonPlayer({ url }: { url: string }) {
  const [src, setSrc] = useState(''),
    [error, setError] = useState(false)
  useEffect(() => {
    const abort = new AbortController()
    let object = ''
    ;(async () => {
      const res = await request(url, { signal: abort.signal })
      if (!res.ok) throw Error()
      const blob = await res.blob()
      if (!abort.signal.aborted) {
        object = URL.createObjectURL(blob)
        setSrc(object)
      }
    })().catch(() => {
      if (!abort.signal.aborted) setError(true)
    })
    return () => {
      abort.abort()
      if (object) URL.revokeObjectURL(object)
    }
  }, [url])
  return error ? (
    <p role="alert">The lesson could not load. Reload the page to try again.</p>
  ) : (
    <video
      className="player"
      aria-label="From task to AI brief"
      src={src || undefined}
      controls
      playsInline
      preload="metadata"
    />
  )
}
function ReplayPlayer({ url }: { url: string }) {
  const u = new URL(url)
  const youtube = ['www.youtube.com', 'youtube.com', 'youtu.be'].includes(
    u.hostname,
  )
    ? u.hostname === 'youtu.be'
      ? u.pathname.slice(1)
      : u.searchParams.get('v') || u.pathname.split('/embed/')[1]
    : null
  const vimeo =
    u.hostname === 'vimeo.com' || u.hostname === 'player.vimeo.com'
      ? u.pathname.split('/').pop()
      : null
  const embed =
    youtube && /^[\w-]{11}$/.test(youtube)
      ? `https://www.youtube-nocookie.com/embed/${youtube}`
      : vimeo && /^\d+$/.test(vimeo)
        ? `https://player.vimeo.com/video/${vimeo}`
        : null
  return embed ? (
    <iframe
      className="player"
      title="Session replay"
      src={embed}
      allowFullScreen
    />
  ) : /\.(mp4|webm)$/i.test(u.pathname) ? (
    <video className="player" src={url} controls playsInline />
  ) : (
    <a className="btn primary" href={url} target="_blank" rel="noreferrer">
      Watch recording <Play size={16} />
    </a>
  )
}
export function Lesson({
  r,
  w,
  change,
  notify,
}: {
  r: Resource
  w: Workspace
  change: Change
  notify: (msg: string) => void
}) {
  const state = w.progress.find((p) => p.resource_id === r.id),
    [draft, setDraft] = useState(state?.draft || r.template || '')
  const list = catalog(w).filter((x) =>
      r.kind === 'Replay' ? x.kind === 'Replay' : x.kind !== 'Replay',
    ),
    index = list.findIndex((v) => v.id === r.id),
    next = list[index + 1],
    previous = list[index - 1]
  return (
    <>
      <a className="back" href="/videos">
        <ArrowLeft size={15} /> Course hub
      </a>
      <Heading title={r.title} sub={r.summary} />
      <div className="detail-grid">
        <article className="panel reading">
          <span className="section-label">
            <BookOpen size={14} />
            {r.kind} <span>·</span> {r.duration}
          </span>
          {r.video && <LessonPlayer url={r.video} />}
          {r.replay && <ReplayPlayer url={r.replay} />}
          {r.body.map(([h, p]) => (
            <section key={h}>
              <h2>{h}</h2>
              <p>{p}</p>
            </section>
          ))}
          {r.template && (
            <div>
              <label className="label" htmlFor="draft">
                Your prompt
              </label>
              <textarea
                id="draft"
                rows={8}
                maxLength={10000}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
              />
              <div className="actions">
                <button
                  className="btn primary"
                  onClick={async () => {
                    if (await change(r.id, { draft })) notify('Prompt saved')
                  }}
                >
                  Save prompt
                </button>
                <button
                  className="btn"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(draft)
                      notify('Prompt copied')
                    } catch {
                      notify(
                        'Select the prompt and copy it using your keyboard.',
                      )
                    }
                  }}
                >
                  <Copy size={15} /> Copy
                </button>
              </div>
            </div>
          )}
          <div className="lesson-controls">
            <button
              className={`btn ${state?.completed ? '' : 'primary'}`}
              aria-pressed={!!state?.completed}
              onClick={() => change(r.id, { completed: !state?.completed })}
            >
              <CheckCircle2 size={16} />
              {state?.completed ? 'Completed' : 'Mark complete'}
            </button>
            <button
              className="btn"
              aria-pressed={!!state?.saved}
              onClick={() => change(r.id, { saved: !state?.saved })}
            >
              <Bookmark size={15} />
              {state?.saved ? 'Saved' : 'Save resource'}
            </button>
          </div>
          <div className="prev-next">
            {previous && (
              <a href={`/videos/${previous.id}`}>
                <ArrowLeft size={14} /> Previous
              </a>
            )}
            {next && (
              <a href={`/videos/${next.id}`}>
                Next resource <ArrowRight size={14} />
              </a>
            )}
          </div>
        </article>
        <aside className="panel sequence">
          <span className="section-label">
            <Layers3 size={15} /> In this collection
          </span>
          <h2>{r.kind === 'Replay' ? 'Session replays' : 'AI foundations'}</h2>
          {list.map((x) => (
            <a
              key={x.id}
              className={r.id === x.id ? 'current' : ''}
              href={`/videos/${x.id}`}
            >
              {w.progress.find((p) => p.resource_id === x.id)?.completed ? (
                <CheckCircle2 size={17} />
              ) : (
                <BookOpen size={17} />
              )}
              <span>{x.title}</span>
              <ChevronRight size={15} />
            </a>
          ))}
        </aside>
      </div>
    </>
  )
}
export function Challenge({ w }: { w: Workspace }) {
  const count = w.challenge.steps.filter(
    (id) => w.progress.find((p) => p.resource_id === id)?.completed,
  ).length
  return (
    <>
      <Heading
        title="Monthly challenge"
        sub="A small project you can finish with the resources in your course hub."
      />
      <section className="challenge-banner">
        <div>
          <span className="feature-label">
            <Flag size={14} /> Foundations challenge
          </span>
          <h2>{w.challenge.title}</h2>
          <p>{w.challenge.description}</p>
        </div>
      </section>
      <div className="section-title">
        <h2>Your checklist</h2>
        <span>
          {count} of {w.challenge.steps.length} complete
        </span>
      </div>
      <div className="panel steps">
        {w.challenge.steps.map((id, i) => {
          const r = w.resources.find((x) => x.id === id)!
          const done = w.progress.find((x) => x.resource_id === id)?.completed
          return (
            <a href={`/videos/${id}`} key={id}>
              <b className={done ? 'done' : ''}>
                {done ? <Check size={17} /> : i + 1}
              </b>
              <div>
                <strong>{r.title}</strong>
                <small>
                  {r.kind} · {r.duration}
                </small>
              </div>
              <ArrowRight size={17} />
            </a>
          )
        })}
      </div>
    </>
  )
}
export function Sessions({
  w,
  selected,
}: {
  w: Workspace
  selected?: Session
}) {
  const [past, setPast] = useState(false)
  const shown = selected
    ? [selected]
    : w.sessions.filter((s) => upcoming(s) !== past)
  return (
    <>
      {selected && (
        <a className="back" href="/sessions">
          <ArrowLeft size={15} /> Live sessions
        </a>
      )}
      <Heading
        title={selected?.title || 'Live sessions'}
        sub={
          selected
            ? undefined
            : 'Workshops and office hours with the Academy team. All times are shown in Helsinki time.'
        }
      />
      {!selected && (
        <div className="tab-bar session-tabs">
          {['Upcoming', 'Past sessions'].map((v, i) => (
            <button
              onClick={() => setPast(!!i)}
              key={v}
              className={past === !!i ? 'active' : ''}
            >
              {v}
            </button>
          ))}
        </div>
      )}
      {shown.map((s) => (
        <article className="panel session-detail" key={s.id}>
          <div className="date-tile">
            <small>{date(s.starts_at, { month: 'short' })}</small>
            <b>{date(s.starts_at, { day: '2-digit' })}</b>
          </div>
          <div>
            <span className="section-label">
              <Video size={14} />
              {s.kind}
              {s.tentative ? ' · Tentative' : ''}
            </span>
            {!selected && (
              <h2>
                <a href={`/sessions/${s.id}`}>{s.title}</a>
              </h2>
            )}
            <p>{s.description}</p>
            <p className="metadata">
              {date(s.starts_at, {
                weekday: 'long',
                day: 'numeric',
                month: 'long',
                year: 'numeric',
              })}{' '}
              · {date(s.starts_at, { hour: '2-digit', minute: '2-digit' })}{' '}
              Helsinki · {s.minutes} min · {s.host}
            </p>
            <div className="actions">
              {upcoming(s) && (
                <button className="btn" onClick={() => calendarLink(s)}>
                  <ArrowDownToLine size={15} /> Add to calendar
                </button>
              )}
              {upcoming(s) && s.join_url && (
                <a
                  className="btn primary"
                  href={s.join_url}
                  target="_blank"
                  rel="noreferrer"
                >
                  Join session <ArrowUpRight size={15} />
                </a>
              )}
              {s.replay_url && (
                <a className="btn" href={`/videos/replay-${s.id}`}>
                  View replay <Play size={14} />
                </a>
              )}
            </div>
            {!s.join_url && upcoming(s) && (
              <p className="hint">
                The join link will appear here when the host publishes it.
              </p>
            )}
            {!s.replay_url && !upcoming(s) && (
              <p className="hint">Replay coming soon.</p>
            )}
          </div>
        </article>
      ))}
      {!shown.length && (
        <Empty title={past ? 'No past sessions yet' : 'New dates coming soon'}>
          Session details and published replays will appear here.
        </Empty>
      )}
    </>
  )
}
