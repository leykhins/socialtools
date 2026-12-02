import type { Credentials, DailyRow, FetchResult, PostRow } from './types'
import { addDays, mapLimit, num, sum, TokenError } from './types'

/** LinkedIn Pages (organizations) through the Community Management API. Code adapted from eos. */

const API = 'https://api.linkedin.com/rest'

export function linkedinConfig() {
  const c = useRuntimeConfig().linkedin
  return { clientId: String(c.clientId ?? ''), clientSecret: String(c.clientSecret ?? ''), apiVersion: String(c.apiVersion ?? ''), scopes: String(c.scopes ?? '') }
}

export function linkedinErrorMessage(status: number | undefined, body: unknown): string {
  const msg = (body as { message?: string })?.message ?? ''
  if (status === 401) return `LinkedIn rejected the access token${msg ? ` (${msg})` : ''}. Reconnect the account.`
  if (status === 403) return `LinkedIn refused access${msg ? ` (${msg})` : ''}. The person who connected must be a Page admin, and the app needs the Community Management API with r_organization_social and rw_organization_admin.`
  if (status === 426 || /version/i.test(msg)) return `LinkedIn doesn't accept API version ${linkedinConfig().apiVersion}${msg ? ` (${msg})` : ''}. Set NUXT_LINKEDIN_API_VERSION to an earlier month (YYYYMM).`
  return `LinkedIn request failed${status ? ` (${status})` : ''}${msg ? `: ${msg}` : ''}.`
}

export const orgUrn = (id: string) => `urn:li:organization:${id}`

/** Swap an authorization code, or a refresh token, for tokens. */
export async function linkedinTokens(params: Record<string, string>) {
  const cfg = linkedinConfig()
  const res = await fetch('https://www.linkedin.com/oauth/v2/accessToken', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ ...params, client_id: cfg.clientId, client_secret: cfg.clientSecret }),
  })
  const body = await res.json().catch(() => null) as { access_token?: string, expires_in?: number, refresh_token?: string, error_description?: string } | null
  if (!res.ok || !body?.access_token) throw new TokenError(`LinkedIn didn't issue a token${body?.error_description ? `: ${body.error_description}` : ''}.`)
  return {
    accessToken: body.access_token,
    refreshToken: body.refresh_token ?? null,
    expiresAt: body.expires_in ? new Date(Date.now() + body.expires_in * 1000).toISOString() : null,
  }
}

/** GET a LinkedIn REST path, sent as written (Rest.li values like List(...) must not be re-encoded). */
async function call<T>(token: string, pathAndQuery: string): Promise<{ res: Response, body: T }> {
  let res: Response
  try {
    res = await fetch(`${API}${pathAndQuery}`, {
      headers: {
        'Authorization': `Bearer ${token}`,
        'LinkedIn-Version': linkedinConfig().apiVersion,
        'X-Restli-Protocol-Version': '2.0.0',
        'Accept': 'application/json',
      },
    })
  }
  catch (e) {
    throw new Error(`Couldn't reach LinkedIn: ${(e as Error).message}`)
  }
  return { res, body: await res.json().catch(() => null) as T }
}

/** A client for one connection that renews the token once when LinkedIn says it has expired. */
export function linkedinClient(creds: Pick<Credentials, 'accessToken' | 'refreshToken' | 'onRenew'>) {
  let token = creds.accessToken
  let renewed = false
  return async function get<T = any>(pathAndQuery: string): Promise<T> {
    let { res, body } = await call<T>(token, pathAndQuery)
    if (res.status === 401 && !renewed && creds.refreshToken) {
      renewed = true
      const t = await linkedinTokens({ grant_type: 'refresh_token', refresh_token: creds.refreshToken })
      token = t.accessToken
      await creds.onRenew(t.accessToken, t.refreshToken ?? creds.refreshToken, t.expiresAt)
      ;({ res, body } = await call<T>(token, pathAndQuery))
    }
    if (res.status === 401) throw new TokenError(linkedinErrorMessage(401, body))
    if (!res.ok) throw new Error(linkedinErrorMessage(res.status, body))
    return body
  }
}

/** Pages the signed-in member administers. */
export async function linkedinAdminPages(accessToken: string) {
  const get = linkedinClient({ accessToken, refreshToken: null, onRenew: async () => {} })
  const acls = await get<{ elements?: { organization?: string, organizationTarget?: string }[] }>(
    '/organizationAcls?q=roleAssignee&role=ADMINISTRATOR&state=APPROVED&count=50')
  const ids = [...new Set((acls.elements ?? []).map(e => (e.organization ?? e.organizationTarget ?? '').split(':').pop()).filter((x): x is string => !!x))]
  return mapLimit(ids, 4, async (id) => {
    const org = await get<{ localizedName?: string, vanityName?: string }>(`/organizations/${id}`).catch(() => null)
    return { externalId: id, name: org?.localizedName ?? `Page ${id}`, handle: org?.vanityName ?? null, avatarUrl: null as string | null }
  })
}

const intervals = (since: string, until: string) =>
  `(timeRange:(start:${Date.parse(`${since}T00:00:00Z`)},end:${Date.parse(`${until}T00:00:00Z`)}),timeGranularityType:DAY)`

const dayOf = (ms: unknown) => (typeof ms === 'number' ? new Date(ms).toISOString().slice(0, 10) : null)

interface Elements<T> { elements?: T[] }
type Range = { timeRange?: { start?: number } }

/** Account numbers for [since, until) and the latest posts. */
export async function fetchLinkedIn(creds: Credentials, since: string): Promise<FetchResult> {
  const get = linkedinClient(creds)
  const urn = encodeURIComponent(orgUrn(creds.externalId))
  const until = addDays(new Date().toISOString().slice(0, 10), 1)
  const span = intervals(since, until)
  const warnings: string[] = []
  const soft = async <T>(what: string, p: Promise<T>): Promise<T | null> => {
    try { return await p }
    catch (e) {
      if (e instanceof TokenError) throw e
      warnings.push(`${what}: ${(e as Error).message}`)
      return null
    }
  }

  const [size, followers, shares, pages] = await Promise.all([
    soft('Follower total', get<{ firstDegreeSize?: number }>(`/networkSizes/${urn}?edgeType=COMPANY_FOLLOWED_BY_MEMBER`)),
    soft('Follower gains', get<Elements<Range & { followerGains?: { organicFollowerGain?: number, paidFollowerGain?: number } }>>(
      `/organizationalEntityFollowerStatistics?q=organizationalEntity&organizationalEntity=${urn}&timeIntervals=${span}`)),
    soft('Impressions and engagement', get<Elements<Range & { totalShareStatistics?: Record<string, number> }>>(
      `/organizationalEntityShareStatistics?q=organizationalEntity&organizationalEntity=${urn}&timeIntervals=${span}`)),
    soft('Page views', get<Elements<Range & { totalPageStatistics?: { views?: Record<string, any> } }>>(
      `/organizationPageStatistics?q=organization&organization=${urn}&timeIntervals=${span}`)),
  ])

  const days: DailyRow[] = []
  for (const e of followers?.elements ?? []) {
    const day = dayOf(e.timeRange?.start)
    if (day) days.push({ day, follower_gain: sum(e.followerGains?.organicFollowerGain, e.followerGains?.paidFollowerGain) })
  }
  for (const e of shares?.elements ?? []) {
    const day = dayOf(e.timeRange?.start)
    const s = e.totalShareStatistics ?? {}
    if (day) days.push({ day, impressions: num(s.impressionCount), reach: num(s.uniqueImpressionsCount), engagements: sum(num(s.clickCount), num(s.likeCount), num(s.commentCount), num(s.shareCount)) })
  }
  for (const e of pages?.elements ?? []) {
    const day = dayOf(e.timeRange?.start)
    // The views field has moved between API versions, so check both places.
    const v = e.totalPageStatistics?.views ?? {}
    if (day) days.push({ day, profile_views: num(v.allPageViews?.pageViews ?? v.allPageViews ?? v.pageViews) })
  }

  const posts = await soft('Recent posts', fetchLinkedInPosts(get, urn)) ?? []
  return { followers: num(size?.firstDegreeSize), days, posts, warnings }
}

interface LiPost {
  id: string
  commentary?: string
  publishedAt?: number
  createdAt?: number
  lifecycleState?: string
  content?: { media?: { id?: string }, multiImage?: unknown, article?: { thumbnail?: string, source?: string }, poll?: unknown }
}

async function fetchLinkedInPosts(get: ReturnType<typeof linkedinClient>, urn: string): Promise<PostRow[]> {
  const list = await get<Elements<LiPost>>(`/posts?author=${urn}&q=author&count=20&sortBy=LAST_MODIFIED`)
  const items = (list.elements ?? []).filter(p => p.lifecycleState !== 'DRAFT')
  if (!items.length) return []

  // Lifetime stats for these posts, in one call. shares and ugcPosts are separate lists.
  const enc = (ids: string[]) => ids.map(encodeURIComponent).join(',')
  const shareIds = items.filter(p => p.id.includes(':share:')).map(p => p.id)
  const ugcIds = items.filter(p => p.id.includes(':ugcPost:')).map(p => p.id)
  let q = `/organizationalEntityShareStatistics?q=organizationalEntity&organizationalEntity=${urn}`
  if (shareIds.length) q += `&shares=List(${enc(shareIds)})`
  if (ugcIds.length) q += `&ugcPosts=List(${enc(ugcIds)})`
  const stats = await get<Elements<{ share?: string, ugcPost?: string, totalShareStatistics?: Record<string, number> }>>(q).catch(() => null)
  const byId = new Map((stats?.elements ?? []).map(e => [e.share ?? e.ugcPost ?? '', e.totalShareStatistics ?? {}]))

  return items.map((p) => {
    const s = byId.get(p.id) ?? {}
    const ts = p.publishedAt ?? p.createdAt ?? Date.now()
    const kind = p.content?.multiImage ? 'carousel' : p.content?.media ? 'media' : p.content?.article ? 'article' : p.content?.poll ? 'poll' : 'text'
    return {
      external_id: p.id,
      published_at: new Date(ts).toISOString(),
      text: p.commentary ?? null,
      permalink: `https://www.linkedin.com/feed/update/${p.id}`,
      image_url: p.content?.article?.thumbnail?.startsWith('http') ? p.content.article.thumbnail : null,
      media_type: kind,
      impressions: num(s.impressionCount),
      reach: num(s.uniqueImpressionsCount),
      engagements: sum(num(s.clickCount), num(s.likeCount), num(s.commentCount), num(s.shareCount)),
      reactions: num(s.likeCount),
      comments: num(s.commentCount),
      shares: num(s.shareCount),
      clicks: num(s.clickCount),
    }
  })
}
