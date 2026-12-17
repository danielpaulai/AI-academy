import type { SupabaseClient } from '@supabase/supabase-js'
export type Member = {
  id: string
  email: string
  status: string
  admin: boolean
  allowed: boolean
  until?: string
  manage?: string
  invoice?: string
}
export type Resource = {
  id: string
  title: string
  kind: string
  duration: string
  art: number
  summary: string
  body: [string, string][]
  video?: string
  template?: string
  replay?: string
}
export type Session = {
  id: string
  title: string
  kind: string
  starts_at: string
  minutes: number
  description: string
  host: string
  tentative: boolean
  join_url?: string
  replay_url?: string
}
export type Progress = {
  resource_id: string
  saved: boolean
  completed: boolean
  draft: string
}
export type Workspace = {
  member: Member
  resources: Resource[]
  sessions: Session[]
  challenge: { title: string; description: string; steps: string[] }
  progress: Progress[]
}
export type Config = {
  demo: boolean
  url: string
  key: string
  checkout: string | null
}
export type Change = (
  id: string,
  fields: Partial<Pick<Progress, 'saved' | 'completed' | 'draft'>>,
) => Promise<boolean>
let auth: SupabaseClient | null = null
export async function connect(config: Config) {
  if (!config.demo && !auth) {
    const { createClient } = await import('@supabase/supabase-js')
    auth = createClient(config.url, config.key)
  }
  return auth
}
export async function request(url: string, options: RequestInit = {}) {
  const session = auth ? (await auth.auth.getSession()).data.session : null
  return fetch(url, {
    ...options,
    headers: {
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...(session ? { Authorization: `Bearer ${session.access_token}` } : {}),
      ...options.headers,
    },
  })
}
export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message)
  }
}
export async function api<T>(
  url: string,
  options: RequestInit = {},
): Promise<T> {
  const response = await request(url, options)
  const data = await response.json()
  if (!response.ok)
    throw new ApiError(response.status, data.error || 'Please try again.')
  return data
}
export function catalog(w: Workspace): Resource[] {
  return [
    ...w.resources,
    ...w.sessions
      .filter((s) => s.replay_url)
      .map((s) => ({
        id: `replay-${s.id}`,
        title: s.title,
        kind: 'Replay',
        duration: `${s.minutes} min`,
        art: 0,
        summary: s.description,
        body: [] as [string, string][],
        replay: s.replay_url,
      })),
  ]
}
export function date(value: Date | string, format: Intl.DateTimeFormatOptions) {
  return new Intl.DateTimeFormat('en-GB', {
    ...format,
    timeZone: 'Europe/Helsinki',
  }).format(new Date(value))
}
export function upcoming(s: Session) {
  return new Date(s.starts_at).getTime() + s.minutes * 60000 > Date.now()
}
export function calendarLink(s: Session) {
  const stamp = (d: Date) =>
    d
      .toISOString()
      .replace(/[-:]/g, '')
      .replace(/\.\d{3}/, '')
  const escape = (v: string) =>
    v
      .replace(/\\/g, '\\\\')
      .replace(/\r?\n/g, '\\n')
      .replace(/,/g, '\\,')
      .replace(/;/g, '\\;')
  const start = new Date(s.starts_at),
    end = new Date(start.getTime() + s.minutes * 60000)
  const content = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//AI Academy//Sessions//EN',
    'BEGIN:VEVENT',
    `UID:${s.id}@ai-academy`,
    `DTSTAMP:${stamp(new Date())}`,
    `DTSTART:${stamp(start)}`,
    `DTEND:${stamp(end)}`,
    `SUMMARY:${escape(s.title)}`,
    `DESCRIPTION:${escape(s.description)}`,
    `STATUS:${s.tentative ? 'TENTATIVE' : 'CONFIRMED'}`,
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ].join('\r\n')
  const url = URL.createObjectURL(
    new Blob([content], { type: 'text/calendar' }),
  )
  const a = document.createElement('a')
  a.href = url
  a.download = `${s.id}.ics`
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}
