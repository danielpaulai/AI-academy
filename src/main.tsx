import { useCallback, useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import {
  ArrowRight,
  Bookmark,
  CalendarDays,
  ChevronDown,
  ChevronRight,
  Flag,
  GraduationCap,
  Home,
  Menu,
  PanelLeft,
  Search,
  Settings2,
  UserRound,
  X,
} from 'lucide-react'
import {
  api,
  ApiError,
  catalog,
  connect,
  type Change,
  type Config,
  type Member,
  type Progress,
  type Workspace,
} from './model'
import {
  Challenge,
  Dashboard,
  Empty,
  Heading,
  Lesson,
  Library,
  Sessions,
} from './learning'
import { Account, SignIn, Staff } from './account'
import '@fontsource-variable/dm-sans/wght.css'
import '@fontsource/instrument-serif/latin-400.css'
import '@fontsource/instrument-serif/latin-400-italic.css'
import './styles.css'
const mainNav = [
  { path: '/', name: 'Overview', icon: Home },
  { path: '/videos', name: 'Course hub', icon: GraduationCap },
  { path: '/sessions', name: 'Live sessions', icon: CalendarDays },
  { path: '/challenges', name: 'Monthly challenge', icon: Flag },
]
const personal = [
  { path: '/saved', name: 'Saved resources', icon: Bookmark },
  { path: '/membership', name: 'Membership', icon: UserRound },
]
function SearchBox({ w, close }: { w: Workspace; close: () => void }) {
  const [q, setQ] = useState('')
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    ref.current?.showModal()
  }, [])
  const options = [
    ...catalog(w).map((r) => ({
      name: r.title,
      tag: r.kind,
      path: `/videos/${r.id}`,
    })),
    ...w.sessions.map((s) => ({
      name: s.title,
      tag: s.kind,
      path: `/sessions/${s.id}`,
    })),
    { name: w.challenge.title, tag: 'Challenge', path: '/challenges' },
  ].filter((r) => r.name.toLowerCase().includes(q.toLowerCase()))
  return (
    <dialog
      className="search-dialog"
      ref={ref}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close()
      }}
    >
      <div className="dialog-inner">
        <div className="search-field">
          <Search size={20} />
          <input
            aria-label="Search the Academy"
            autoFocus
            placeholder="Search the Academy…"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
          <button
            className="icon-btn"
            aria-label="Close search"
            onClick={close}
          >
            <X size={18} />
          </button>
        </div>
        <div className="results">
          {options.map((o) => (
            <a href={o.path} onClick={close} key={o.path}>
              <div>
                <strong>{o.name}</strong>
                <small>{o.tag}</small>
              </div>
              <ArrowRight size={15} />
            </a>
          ))}
          {!options.length && <p>No results for “{q}”.</p>}
        </div>
      </div>
    </dialog>
  )
}
function App() {
  const [cfg, setCfg] = useState<Config | null>(null),
    [member, setMember] = useState<Member | null>(null),
    [w, setW] = useState<Workspace | null>(null),
    [ready, setReady] = useState(false),
    [error, setError] = useState(''),
    [msg, setMsg] = useState(''),
    [path, setPath] = useState(location.pathname),
    [menu, setMenu] = useState(false),
    [search, setSearch] = useState(false)
  const version = useRef(0)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const notify = useCallback((text: string) => {
    setMsg(text)
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setMsg(''), 3000)
  }, [])
  const refresh = useCallback(async () => {
    const v = ++version.current
    try {
      const m = await api<Member>('/api/member')
      const data = m.allowed ? await api<Workspace>('/api/workspace') : null
      if (version.current === v) {
        setW(data)
        setMember(m)
        setError('')
      }
    } catch (e) {
      if (version.current !== v) return
      setW(null)
      setMember(null)
      if (e instanceof ApiError && e.status === 401) setError('')
      else setError((e as Error).message)
    } finally {
      if (version.current === v) setReady(true)
    }
  }, [])
  useEffect(() => {
    let off: (() => void) | undefined
    let gone = false
    ;(async () => {
      const c = await api<Config>('/api/config')
      if (gone) return
      setCfg(c)
      const client = await connect(c)
      if (gone) return
      if (client) {
        off = () => subscription.unsubscribe()
        const {
          data: { subscription },
        } = client.auth.onAuthStateChange((event) => {
          if (event === 'SIGNED_OUT') {
            ++version.current
            setW(null)
            setMember(null)
            setReady(true)
          } else if (event === 'SIGNED_IN' || event === 'INITIAL_SESSION')
            setTimeout(() => {
              if (!gone) void refresh()
            }, 0)
        })
      } else await refresh()
    })().catch((e) => {
      setError(e.message)
      setReady(true)
    })
    return () => {
      gone = true
      off?.()
    }
  }, [refresh])
  useEffect(() => {
    const navigate = () => {
      setPath(location.pathname)
      setMenu(false)
      setSearch(false)
      window.scrollTo(0, 0)
    }
    const click = (e: MouseEvent) => {
      if (
        e.defaultPrevented ||
        e.button !== 0 ||
        e.ctrlKey ||
        e.metaKey ||
        e.shiftKey ||
        e.altKey
      )
        return
      const a = (e.target as HTMLElement).closest?.('a')
      if (
        !a ||
        a.target ||
        a.download ||
        !a.getAttribute('href')?.startsWith('/') ||
        a.origin !== location.origin
      )
        return
      e.preventDefault()
      history.pushState(null, '', a.href)
      navigate()
    }
    document.addEventListener('click', click)
    window.addEventListener('popstate', navigate)
    return () => {
      document.removeEventListener('click', click)
      window.removeEventListener('popstate', navigate)
    }
  }, [])
  useEffect(() => {
    if (!member || cfg?.demo) return
    const check = () => {
      if (!document.hidden) void refresh()
    }
    const interval = setInterval(check, 60000)
    document.addEventListener('visibilitychange', check)
    return () => {
      document.removeEventListener('visibilitychange', check)
      clearInterval(interval)
    }
  }, [member?.id, cfg?.demo, refresh])
  useEffect(() => {
    const keys = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setSearch((s) => !s)
      }
      if (e.key === 'Escape') setMenu(false)
    }
    window.addEventListener('keydown', keys)
    return () => window.removeEventListener('keydown', keys)
  }, [])
  const change: Change = async (id, fields) => {
    try {
      const item = await api<Progress>(`/api/progress/${id}`, {
        method: 'PUT',
        body: JSON.stringify(fields),
      })
      setW((old) =>
        old
          ? {
              ...old,
              progress: [
                ...old.progress.filter((i) => i.resource_id !== id),
                item,
              ],
            }
          : old,
      )
      return true
    } catch (e) {
      notify((e as Error).message)
      if (e instanceof ApiError && [401, 403].includes(e.status))
        await refresh()
      return false
    }
  }
  const logout = async () => {
    if (cfg) {
      const { error } = await (await connect(cfg))!.auth.signOut()
      if (error) notify(error.message)
    }
  }
  const group = path.split('/')[1] || '',
    id = path.split('/')[2],
    base = '/' + group
  const current =
    [...mainNav, ...personal].find((n) => n.path === base)?.name ||
    (group === 'staff' ? 'Academy staff' : 'Page')
  useEffect(() => {
    document.title = `${current} · AI Academy`
  }, [current])
  if (error)
    return (
      <main className="status">
        <Heading title="Workspace unavailable" sub={error} />
        <button className="btn" onClick={() => location.reload()}>
          Try again
        </button>
      </main>
    )
  if (!cfg || !ready)
    return (
      <main className="status" role="status">
        <img width="42" src="/academy.svg" alt="" />
        <p>Opening AI Academy…</p>
      </main>
    )
  if (!member) return <SignIn config={cfg} />
  const resource = w && catalog(w).find((r) => r.id === id)
  const session = w?.sessions.find((s) => s.id === id)
  function links(items: typeof mainNav) {
    return items.map(({ path: url, name, icon: Icon }) => (
      <a
        key={url}
        href={url}
        className={url === base ? 'nav-active' : ''}
        aria-current={url === base ? 'page' : undefined}
      >
        <Icon size={18} />
        <span>{name}</span>
      </a>
    ))
  }
  let page
  if (!w || group === 'membership')
    page = <Account member={member} config={cfg} logout={logout} />
  else if (!group) page = <Dashboard w={w} change={change} />
  else if (group === 'videos' && id && resource)
    page = (
      <Lesson key={id} r={resource} w={w} change={change} notify={notify} />
    )
  else if ((group === 'videos' || group === 'saved') && !id)
    page = (
      <Library key={group} w={w} change={change} saved={group === 'saved'} />
    )
  else if (group === 'challenges' && !id) page = <Challenge w={w} />
  else if (group === 'sessions' && (!id || session))
    page = <Sessions key={id || 'sessions'} w={w} selected={session} />
  else if (group === 'staff' && member.admin)
    page = <Staff w={w} refresh={refresh} notify={notify} />
  else
    page = (
      <Empty title="Page not found">
        <a href="/">Return to your learning desk.</a>
      </Empty>
    )
  return (
    <div className="app-shell">
      {menu && (
        <button
          className="scrim"
          aria-label="Close navigation"
          onClick={() => setMenu(false)}
        />
      )}
      <aside className={`sidebar ${menu ? 'open' : ''}`}>
        <a className="brand" href="/">
          <img src="/academy.svg" width="37" height="37" alt="" />
          <span>AI Academy</span>
        </a>
        <nav aria-label="Workspace">
          <div className="nav-label">Workspace</div>
          {w && links(mainNav)}
          <div className="nav-label second">Personal</div>
          {links(w ? personal : personal.slice(1))}
          {member.admin && (
            <a href="/staff">
              <Settings2 size={18} /> Academy staff
            </a>
          )}
        </nav>
        <div className="side-bottom">
          <a className="profile" href="/membership">
            <div className="avatar">
              <UserRound size={18} />
            </div>
            <div>
              <strong>
                {cfg.demo ? 'Academy member' : member.email.split('@')[0]}
              </strong>
              <small>
                {cfg.demo ? 'Preview workspace' : 'Member workspace'}
              </small>
            </div>
            <ChevronDown size={14} />
          </a>
        </div>
      </aside>
      <div className="main-shell">
        <header className="topbar">
          <div className="breadcrumbs">
            <button
              className="mobile-toggle icon-btn"
              aria-label="Open navigation"
              onClick={() => setMenu(true)}
            >
              <Menu size={21} />
            </button>
            <PanelLeft className="desktop-icon" size={17} />
            <span>Workspace</span>
            <ChevronRight size={12} />
            <strong>{member.allowed ? current : 'Membership'}</strong>
          </div>
          {w && (
            <button className="global-search" onClick={() => setSearch(true)}>
              <Search size={16} />
              <span>Search academy</span>
              <kbd>⌘ K</kbd>
            </button>
          )}
        </header>
        <main className="content">{page}</main>
      </div>
      {search && w && <SearchBox w={w} close={() => setSearch(false)} />}
      <div className={msg ? 'toast show' : 'toast'} role="status">
        {msg}
      </div>
    </div>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
