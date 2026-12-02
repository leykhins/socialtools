export type Platform = 'linkedin' | 'facebook' | 'instagram'
export const PLATFORM_NAME: Record<Platform, string> = { linkedin: 'LinkedIn', facebook: 'Facebook', instagram: 'Instagram' }

/** One day of account numbers. null means the platform didn't report it. */
export interface DailyRow {
  day: string
  followers?: number | null
  follower_gain?: number | null
  impressions?: number | null
  reach?: number | null
  engagements?: number | null
  profile_views?: number | null
}

export interface PostRow {
  external_id: string
  published_at: string
  text: string | null
  permalink: string | null
  image_url: string | null
  media_type: string | null
  impressions: number | null
  reach: number | null
  engagements: number | null
  reactions: number | null
  comments: number | null
  shares: number | null
  clicks: number | null
}

/** What a platform fetcher hands back to the sync. */
export interface FetchResult {
  followers: number | null
  days: DailyRow[]
  posts: PostRow[]
  /** Parts that failed without sinking the whole sync, shown to the user. */
  warnings: string[]
}

export interface Credentials {
  externalId: string
  accessToken: string
  refreshToken: string | null
  /** Called when the platform hands back renewed tokens. */
  onRenew: (access: string, refresh: string | null, expiresAt: string | null) => Promise<void>
}

/** A thrown error that means the token is no longer good, so the connection is marked expired. */
export class TokenError extends Error {}

/** ISO date (YYYY-MM-DD) n days before today, UTC. */
export function daysAgo(n: number) {
  const d = new Date()
  d.setUTCHours(0, 0, 0, 0)
  d.setUTCDate(d.getUTCDate() - n)
  return d.toISOString().slice(0, 10)
}

export function addDays(iso: string, n: number) {
  const d = new Date(`${iso}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

export const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null)
export const sum = (...vals: (number | null | undefined)[]) => {
  const n = vals.filter((v): v is number => typeof v === 'number')
  return n.length ? n.reduce((a, b) => a + b, 0) : null
}

/** Run fn over items, at most `limit` at a time. */
export async function mapLimit<T, R>(items: T[], limit: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length)
  let i = 0
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (i < items.length) {
      const idx = i++
      out[idx] = await fn(items[idx]!)
    }
  }))
  return out
}

/** Merge rows for the same day, later values filling gaps. */
export function mergeDays(rows: DailyRow[]): DailyRow[] {
  const map = new Map<string, DailyRow>()
  for (const r of rows) {
    const cur = map.get(r.day) ?? { day: r.day }
    for (const [k, v] of Object.entries(r)) if (v !== null && v !== undefined) (cur as unknown as Record<string, unknown>)[k] = v
    map.set(r.day, cur)
  }
  return [...map.values()].sort((a, b) => a.day.localeCompare(b.day))
}

/**
 * Platforms give today's follower total and daily gains, so work the totals back:
 * a day's total is today's total minus the gains that came after it.
 */
export function backfillFollowers(days: DailyRow[], current: number | null): DailyRow[] {
  if (current === null || !days.length) return days
  const sorted = [...days].sort((a, b) => b.day.localeCompare(a.day))
  let running = current
  for (const d of sorted) {
    d.followers = running
    running -= d.follower_gain ?? 0
  }
  return sorted.reverse()
}
