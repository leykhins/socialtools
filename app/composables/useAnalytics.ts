import type { Database } from '~~/shared/types/database'

type Tables = Database['public']['Tables']
export type ConnectionRow = Tables['social_connections']['Row']
export type DayRow = Tables['account_metrics']['Row']
export type PostMetricRow = Tables['post_metrics']['Row']
export type Platform = 'linkedin' | 'facebook' | 'instagram'
export type DayMetric = 'impressions' | 'reach' | 'engagements' | 'follower_gain' | 'profile_views'

export const PLATFORMS: Record<Platform, { name: string, color: string, order: number }> = {
  linkedin: { name: 'LinkedIn', color: 'var(--linkedin)', order: 0 },
  facebook: { name: 'Facebook', color: 'var(--facebook)', order: 1 },
  instagram: { name: 'Instagram', color: 'var(--instagram)', order: 2 },
}

export const isoDay = (d: Date) => d.toISOString().slice(0, 10)
export function dayOffset(n: number, from = new Date()) {
  const d = new Date(Date.UTC(from.getUTCFullYear(), from.getUTCMonth(), from.getUTCDate()))
  d.setUTCDate(d.getUTCDate() + n)
  return isoDay(d)
}

/** Every day from start to end, inclusive. */
export function dayRange(start: string, end: string) {
  const out: string[] = []
  for (let d = start; d <= end; d = dayOffset(1, new Date(`${d}T00:00:00Z`))) out.push(d)
  return out
}

export function useConnections(clientId: MaybeRefOrGetter<string | null | undefined>) {
  const db = useDb()
  const key = computed(() => `connections:${toValue(clientId)}`)
  return useAsyncData(key, async () => {
    const id = toValue(clientId)
    if (!id) return [] as ConnectionRow[]
    const { data } = await db.from('social_connections').select('*').eq('client_id', id)
    return (data ?? []).sort((a, b) => PLATFORMS[a.platform as Platform].order - PLATFORMS[b.platform as Platform].order || a.name.localeCompare(b.name))
  }, { watch: [key], default: () => [] as ConnectionRow[] })
}

/**
 * Daily numbers and posts for a client's accounts over the last `days` days,
 * plus the period before it so the page can show change.
 */
export function useAnalytics(clientId: MaybeRefOrGetter<string | null | undefined>, days: MaybeRefOrGetter<number>) {
  const db = useDb()
  const key = computed(() => `analytics:${toValue(clientId)}:${toValue(days)}`)
  return useAsyncData(key, async () => {
    const id = toValue(clientId)
    const n = toValue(days)
    const empty = { metrics: [] as DayRow[], posts: [] as PostMetricRow[], start: dayOffset(-(n - 1)), end: dayOffset(0), prevStart: dayOffset(-(2 * n - 1)) }
    if (!id) return empty
    const { data: conns } = await db.from('social_connections').select('id').eq('client_id', id)
    const ids = (conns ?? []).map(c => c.id)
    if (!ids.length) return empty
    const [m, p] = await Promise.all([
      db.from('account_metrics').select('*').in('connection_id', ids).gte('day', empty.prevStart).order('day'),
      db.from('post_metrics').select('*').in('connection_id', ids).gte('published_at', `${empty.start}T00:00:00Z`).order('published_at', { ascending: false }),
    ])
    return { ...empty, metrics: m.data ?? [], posts: p.data ?? [] }
  }, { watch: [key] })
}

/** Total of a daily metric over [start, end]; null when nothing was reported. */
export function total(rows: DayRow[], metric: DayMetric, start: string, end: string) {
  let s = 0
  let any = false
  for (const r of rows) {
    if (r.day < start || r.day > end) continue
    const v = r[metric]
    if (typeof v === 'number') { s += v; any = true }
  }
  return any ? s : null
}

/** Latest follower total on or before `day`. */
export function followersAt(rows: DayRow[], day: string) {
  let best: DayRow | null = null
  for (const r of rows) if (r.day <= day && r.followers !== null && (!best || r.day > best.day)) best = r
  return best?.followers ?? null
}

export function pctChange(now: number | null, before: number | null) {
  if (now === null || before === null || before === 0) return null
  return (now - before) / before
}

const compact = new Intl.NumberFormat('en-CA', { notation: 'compact', maximumFractionDigits: 1 })
const whole = new Intl.NumberFormat('en-CA')
export const fmt = (n: number | null | undefined, short = false) => (n === null || n === undefined ? '–' : short && Math.abs(n) >= 10_000 ? compact.format(n) : whole.format(Math.round(n)))
export const fmtPct = (n: number | null, digits = 1) => (n === null ? '–' : `${(n * 100).toFixed(digits)}%`)
export const fmtDay = (iso: string, opts: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric' }) =>
  new Date(`${iso.slice(0, 10)}T12:00:00Z`).toLocaleDateString('en-CA', { ...opts, timeZone: 'UTC' })
