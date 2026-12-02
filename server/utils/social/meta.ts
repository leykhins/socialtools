import { createHmac } from 'node:crypto'
import type { Credentials, DailyRow, FetchResult, PostRow } from './types'
import { addDays, daysAgo, mapLimit, num, sum, TokenError } from './types'

/** Facebook Pages and Instagram professional accounts through the Graph API. Code adapted from eos. */

export function metaConfig() {
  const c = useRuntimeConfig().meta
  return { appId: String(c.appId ?? ''), appSecret: String(c.appSecret ?? ''), apiVersion: String(c.apiVersion ?? 'v25.0') }
}

export const META_SCOPES = ['pages_show_list', 'pages_read_engagement', 'read_insights', 'business_management', 'instagram_basic', 'instagram_manage_insights']

function metaErrorMessage(name: string, body: unknown, what: string): string {
  const err = (body as { error?: { message?: string, code?: number } })?.error
  if (!err) return `${name} request failed for ${what}.`
  const msg = (err.message ?? '').replace(/\s+$/, '')
  if (err.code === 190) return `${name} rejected the access token (${msg}). Reconnect the account.`
  if (err.code === 100) return `${name} doesn't accept ${what}: ${msg}`
  if (err.code === 10 || err.code === 200) return `${name} refused access to ${what}: ${msg} The connection needs read_insights or instagram_manage_insights.`
  return `${name} request failed for ${what}: ${msg || 'unknown error'}`
}

/**
 * GET a Graph API path. Adds appsecret_proof when `proof` is set (tokens issued to this app);
 * pasted tokens may come from another app, so they go without it.
 */
export async function metaGet<T = any>(token: string, path: string, query: Record<string, string>, what: string, opts: { name?: string, proof?: boolean } = {}): Promise<T> {
  const { appSecret, apiVersion } = metaConfig()
  const name = opts.name ?? 'Meta'
  const params = new URLSearchParams({ ...query, access_token: token })
  if (opts.proof && appSecret) params.set('appsecret_proof', createHmac('sha256', appSecret).update(token).digest('hex'))
  let res: Response
  try {
    res = await fetch(`https://graph.facebook.com/${apiVersion}${path}?${params}`, { headers: { Accept: 'application/json' } })
  }
  catch (e) {
    throw new Error(`Couldn't reach ${name}: ${(e as Error).message}`)
  }
  const body = await res.json().catch(() => null) as T & { error?: { code?: number } }
  if (!res.ok || body?.error) {
    const msg = metaErrorMessage(name, body, what)
    throw body?.error?.code === 190 ? new TokenError(msg) : new Error(msg)
  }
  return body
}

/** Swap the login code for a long-lived user token (about 60 days). */
export async function metaUserToken(code: string, redirectUri: string) {
  const { appId, appSecret } = metaConfig()
  const short = await metaGet<{ access_token: string }>('', '/oauth/access_token',
    { client_id: appId, client_secret: appSecret, redirect_uri: redirectUri, code }, 'the login code')
  const long = await metaGet<{ access_token: string }>('', '/oauth/access_token',
    { grant_type: 'fb_exchange_token', client_id: appId, client_secret: appSecret, fb_exchange_token: short.access_token }, 'a long-lived token')
  return long.access_token
}

export interface MetaAccount {
  platform: 'facebook' | 'instagram'
  externalId: string
  name: string
  handle: string | null
  avatarUrl: string | null
  /** Page access token; Instagram accounts use their Page's token. */
  token: string
}

/** Facebook Pages the user manages, and the Instagram accounts linked to them. */
export async function metaAccounts(userToken: string, proof: boolean): Promise<MetaAccount[]> {
  const res = await metaGet<{ data?: { id: string, name: string, access_token?: string, picture?: { data?: { url?: string } }, instagram_business_account?: { id: string, username?: string, name?: string, profile_picture_url?: string } }[] }>(
    userToken, '/me/accounts',
    { fields: 'id,name,access_token,picture{url},instagram_business_account{id,username,name,profile_picture_url}', limit: '100' },
    'your Pages', { name: 'Facebook', proof })
  const out: MetaAccount[] = []
  for (const p of res.data ?? []) {
    if (!p.access_token) continue
    out.push({ platform: 'facebook', externalId: p.id, name: p.name, handle: null, avatarUrl: p.picture?.data?.url ?? null, token: p.access_token })
    const ig = p.instagram_business_account
    if (ig) out.push({ platform: 'instagram', externalId: ig.id, name: ig.name || ig.username || p.name, handle: ig.username ?? null, avatarUrl: ig.profile_picture_url ?? null, token: p.access_token })
  }
  return out
}

interface Insight { name?: string, values?: { value: unknown, end_time?: string }[], total_value?: { value?: unknown } }

/** Meta's daily end_time is the start of the next day, so step back one. */
const insightDay = (endTime?: string) => (endTime ? addDays(endTime.slice(0, 10), -1) : null)

function softRunner(warnings: string[]) {
  return async <T>(what: string, p: Promise<T>): Promise<T | null> => {
    try { return await p }
    catch (e) {
      if (e instanceof TokenError) throw e
      warnings.push(`${what}: ${(e as Error).message}`)
      return null
    }
  }
}

// ---------------------------------------------------------------------------
// Facebook Page
// ---------------------------------------------------------------------------

const FB_DAILY: { metric: string, field: keyof DailyRow, label: string }[] = [
  { metric: 'page_media_view', field: 'impressions', label: 'Views' },
  { metric: 'page_total_media_view_unique', field: 'reach', label: 'Reach' },
  { metric: 'page_post_engagements', field: 'engagements', label: 'Engagement' },
  { metric: 'page_views_total', field: 'profile_views', label: 'Page views' },
  { metric: 'page_daily_follows_unique', field: 'follower_gain', label: 'New followers' },
]

export async function fetchFacebook(creds: Credentials, since: string, proof: boolean): Promise<FetchResult> {
  const warnings: string[] = []
  const soft = softRunner(warnings)
  const g = <T>(path: string, q: Record<string, string>, what: string) => metaGet<T>(creds.accessToken, path, q, what, { name: 'Facebook', proof })
  const until = addDays(daysAgo(0), 1)
  const id = creds.externalId

  const page = await g<{ followers_count?: number, fan_count?: number }>(`/${id}`, { fields: 'followers_count,fan_count' }, 'the Page')

  // One call per metric, so a retired metric doesn't take the others down with it.
  const series = await Promise.all(FB_DAILY.map(m =>
    soft(m.label, g<{ data?: Insight[] }>(`/${id}/insights`, { metric: m.metric, period: 'day', since, until }, m.metric))))
  const days: DailyRow[] = []
  FB_DAILY.forEach((m, i) => {
    for (const v of series[i]?.data?.[0]?.values ?? []) {
      const day = insightDay(v.end_time)
      if (day) days.push({ day, [m.field]: num(v.value) })
    }
  })

  const posts = await soft('Recent posts', fetchFacebookPosts(g, id)) ?? []
  return { followers: num(page.followers_count ?? page.fan_count), days, posts, warnings }
}

type Getter = <T>(path: string, q: Record<string, string>, what: string) => Promise<T>

async function fetchFacebookPosts(g: Getter, pageId: string): Promise<PostRow[]> {
  const res = await g<{ data?: { id: string, message?: string, created_time: string, permalink_url?: string, full_picture?: string, status_type?: string, shares?: { count?: number }, reactions?: { summary?: { total_count?: number } }, comments?: { summary?: { total_count?: number } } }[] }>(
    `/${pageId}/posts`,
    { fields: 'id,message,created_time,permalink_url,full_picture,status_type,shares,reactions.summary(total_count).limit(0),comments.summary(total_count).limit(0)', limit: '20' },
    'recent posts')
  return mapLimit(res.data ?? [], 4, async (p) => {
    const ins = await g<{ data?: Insight[] }>(`/${p.id}/insights`, { metric: 'post_media_view,post_total_media_view_unique,post_clicks' }, 'post insights').catch(() => null)
    const val = (name: string) => num(ins?.data?.find(d => d.name === name)?.values?.[0]?.value)
    const reactions = num(p.reactions?.summary?.total_count)
    const comments = num(p.comments?.summary?.total_count)
    const shares = num(p.shares?.count) ?? 0
    const clicks = val('post_clicks')
    return {
      external_id: p.id,
      published_at: p.created_time,
      text: p.message ?? null,
      permalink: p.permalink_url ?? null,
      image_url: p.full_picture ?? null,
      media_type: p.status_type ?? null,
      impressions: val('post_media_view'),
      reach: val('post_total_media_view_unique'),
      engagements: sum(reactions, comments, shares, clicks),
      reactions,
      comments,
      shares,
      clicks,
    }
  })
}

// ---------------------------------------------------------------------------
// Instagram professional account
// ---------------------------------------------------------------------------

const IG_DAILY: { metric: string, field: keyof DailyRow }[] = [
  { metric: 'views', field: 'impressions' },
  { metric: 'reach', field: 'reach' },
  { metric: 'total_interactions', field: 'engagements' },
  { metric: 'profile_views', field: 'profile_views' },
]

export async function fetchInstagram(creds: Credentials, since: string, proof: boolean): Promise<FetchResult> {
  const warnings: string[] = []
  const soft = softRunner(warnings)
  const g = <T>(path: string, q: Record<string, string>, what: string) => metaGet<T>(creds.accessToken, path, q, what, { name: 'Instagram', proof })
  const id = creds.externalId
  const today = daysAgo(0)
  // Instagram keeps daily account numbers for about 30 days.
  const from = since < daysAgo(29) ? daysAgo(29) : since

  const account = await g<{ followers_count?: number }>(`/${id}`, { fields: 'followers_count' }, 'the account')

  // These metrics only come as a total per request, so ask one day at a time.
  // Find which metrics this account accepts on the first day, then use that set.
  const dayList: string[] = []
  for (let d = from; d <= today; d = addDays(d, 1)) dayList.push(d)
  const askDay = (day: string, metrics: string[]) => g<{ data?: Insight[] }>(`/${id}/insights`,
    { metric: metrics.join(','), period: 'day', metric_type: 'total_value', since: day, until: addDays(day, 1) }, metrics.join(', '))
  let accepted = IG_DAILY.map(m => m.metric)
  try {
    await askDay(dayList[0]!, accepted)
  }
  catch (e) {
    if (e instanceof TokenError) throw e
    const probes = await Promise.all(accepted.map(m => askDay(dayList[0]!, [m]).then(() => m).catch(() => null)))
    accepted = probes.filter((m): m is string => !!m)
    const skipped = IG_DAILY.map(m => m.metric).filter(m => !accepted.includes(m))
    if (skipped.length) warnings.push(`Instagram didn't accept ${skipped.join(', ')}, so those are left out.`)
  }

  const days: DailyRow[] = []
  if (accepted.length) {
    const results = await mapLimit(dayList, 5, day => soft(`Daily numbers for ${day}`, askDay(day, accepted)))
    results.forEach((r, i) => {
      const row: DailyRow = { day: dayList[i]! }
      for (const m of IG_DAILY) {
        const v = r?.data?.find(d => d.name === m.metric)?.total_value?.value
        if (v !== undefined) (row as unknown as Record<string, unknown>)[m.field] = num(v)
      }
      days.push(row)
    })
  }

  // follower_count is new followers per day, as a series, for the last 30 days.
  const gains = await soft('New followers', g<{ data?: Insight[] }>(`/${id}/insights`,
    { metric: 'follower_count', period: 'day', since: from, until: addDays(today, 0) }, 'follower_count'))
  for (const v of gains?.data?.[0]?.values ?? []) {
    const day = insightDay(v.end_time)
    if (day) days.push({ day, follower_gain: num(v.value) })
  }

  const posts = await soft('Recent posts', fetchInstagramPosts(g, id)) ?? []
  return { followers: num(account.followers_count), days, posts, warnings }
}

async function fetchInstagramPosts(g: Getter, igId: string): Promise<PostRow[]> {
  const res = await g<{ data?: { id: string, caption?: string, media_type?: string, media_product_type?: string, timestamp: string, permalink?: string, thumbnail_url?: string, media_url?: string, like_count?: number, comments_count?: number }[] }>(
    `/${igId}/media`,
    { fields: 'id,caption,media_type,media_product_type,timestamp,permalink,thumbnail_url,media_url,like_count,comments_count', limit: '20' },
    'recent posts')
  return mapLimit(res.data ?? [], 4, async (m) => {
    const ins = await g<{ data?: Insight[] }>(`/${m.id}/insights`, { metric: 'reach,views,total_interactions,shares,saved' }, 'post insights')
      .catch(() => g<{ data?: Insight[] }>(`/${m.id}/insights`, { metric: 'reach,total_interactions' }, 'post insights'))
      .catch(() => null)
    const val = (name: string) => {
      const d = ins?.data?.find(x => x.name === name)
      return num(d?.values?.[0]?.value ?? d?.total_value?.value)
    }
    const reactions = num(m.like_count)
    const comments = num(m.comments_count)
    const type = m.media_product_type === 'REELS' ? 'reel' : m.media_type === 'CAROUSEL_ALBUM' ? 'carousel' : (m.media_type ?? '').toLowerCase() || null
    return {
      external_id: m.id,
      published_at: m.timestamp,
      text: m.caption ?? null,
      permalink: m.permalink ?? null,
      image_url: m.thumbnail_url ?? (m.media_type === 'VIDEO' ? null : m.media_url ?? null),
      media_type: type,
      impressions: val('views'),
      reach: val('reach'),
      engagements: val('total_interactions') ?? sum(reactions, comments),
      reactions,
      comments,
      shares: val('shares'),
      clicks: null,
    }
  })
}
