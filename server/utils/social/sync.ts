import type { H3Event } from 'h3'
import { serverSupabaseServiceRole } from '#supabase/server'
import type { Database } from '~~/shared/types/database'
import { decryptSecret, encryptSecret } from '../secrets'
import { fetchLinkedIn } from './linkedin'
import { fetchFacebook, fetchInstagram } from './meta'
import type { Credentials, DailyRow, FetchResult, Platform } from './types'
import { backfillFollowers, daysAgo, mergeDays, PLATFORM_NAME, TokenError } from './types'

/**
 * Server-only client with the secret key. Needed for tokens and metric writes; check access first.
 * Scheduled tasks have no request, so they pass nothing and get a bare context.
 */
export function serviceDb(event?: H3Event) {
  return serverSupabaseServiceRole<Database>(event ?? ({ context: {} } as H3Event))
}
type ServiceDb = ReturnType<typeof serviceDb>

export interface NewConnection {
  clientId: string
  platform: Platform
  externalId: string
  name: string
  handle: string | null
  avatarUrl: string | null
  method: 'oauth' | 'token'
  accessToken: string
  refreshToken: string | null
  tokenExpiresAt: string | null
}

/** Add or update a connection and its encrypted tokens. Returns the connection id. */
export async function saveConnection(db: ServiceDb, c: NewConnection) {
  const { data, error } = await db.from('social_connections').upsert({
    client_id: c.clientId,
    platform: c.platform,
    external_id: c.externalId,
    name: c.name,
    handle: c.handle,
    avatar_url: c.avatarUrl,
    method: c.method,
    status: 'active',
    last_error: null,
    token_expires_at: c.tokenExpiresAt,
  }, { onConflict: 'client_id,platform,external_id' }).select('id').single()
  if (error) throw createError({ statusCode: 500, statusMessage: `Couldn't save the connection: ${error.message}` })
  const { error: secretError } = await db.from('connection_secrets').upsert({
    connection_id: data.id,
    access_token: encryptSecret(c.accessToken),
    refresh_token: c.refreshToken ? encryptSecret(c.refreshToken) : null,
    updated_at: new Date().toISOString(),
  })
  if (secretError) throw createError({ statusCode: 500, statusMessage: `Couldn't save the token: ${secretError.message}` })
  return data.id
}

export interface SyncOutcome { ok: boolean, warnings: string[], error?: string, days: number, posts: number }

/**
 * Pull one connection's numbers and store them. The first sync reaches back 90 days
 * (Instagram 30); later syncs redo the last week, since platforms revise recent days.
 */
export async function syncConnection(db: ServiceDb, connectionId: string): Promise<SyncOutcome> {
  const { data: conn, error } = await db.from('social_connections').select('*, connection_secrets(*)').eq('id', connectionId).single()
  if (error || !conn) throw createError({ statusCode: 404, statusMessage: 'Connection not found.' })
  const secret = Array.isArray(conn.connection_secrets) ? conn.connection_secrets[0] : conn.connection_secrets
  const fail = async (message: string, expired = false): Promise<SyncOutcome> => {
    await db.from('social_connections').update({ status: expired ? 'expired' : 'error', last_error: message }).eq('id', conn.id)
    return { ok: false, warnings: [], error: message, days: 0, posts: 0 }
  }
  if (!secret) return fail('No token saved. Reconnect the account.', true)

  let creds: Credentials
  try {
    creds = {
      externalId: conn.external_id,
      accessToken: decryptSecret(secret.access_token),
      refreshToken: secret.refresh_token ? decryptSecret(secret.refresh_token) : null,
      onRenew: async (access, refresh, expiresAt) => {
        await db.from('connection_secrets').update({
          access_token: encryptSecret(access),
          refresh_token: refresh ? encryptSecret(refresh) : null,
          updated_at: new Date().toISOString(),
        }).eq('connection_id', conn.id)
        await db.from('social_connections').update({ token_expires_at: expiresAt }).eq('id', conn.id)
      },
    }
  }
  catch (e) {
    return fail((e as Error).message, true)
  }

  const { count } = await db.from('account_metrics').select('day', { count: 'exact', head: true }).eq('connection_id', conn.id)
  const since = daysAgo(count ? 7 : 90)
  const proof = conn.method === 'oauth'

  let result: FetchResult
  try {
    const platform = conn.platform as Platform
    result = platform === 'linkedin'
      ? await fetchLinkedIn(creds, since)
      : platform === 'facebook'
        ? await fetchFacebook(creds, since, proof)
        : await fetchInstagram(creds, since, proof)
  }
  catch (e) {
    return fail((e as Error).message, e instanceof TokenError)
  }

  const days = backfillFollowers(mergeDays(result.days), result.followers)
  // If the platform gave a total but no daily gains, still record today's total.
  if (result.followers !== null && !days.some(d => d.day === daysAgo(0))) days.push({ day: daysAgo(0), followers: result.followers })

  if (days.length) {
    const { error: e1 } = await db.from('account_metrics').upsert(days.map((d: DailyRow) => ({
      connection_id: conn.id,
      day: d.day,
      followers: d.followers ?? null,
      follower_gain: d.follower_gain ?? null,
      impressions: d.impressions ?? null,
      reach: d.reach ?? null,
      engagements: d.engagements ?? null,
      profile_views: d.profile_views ?? null,
    })))
    if (e1) return fail(`Couldn't save the daily numbers: ${e1.message}`)
  }
  if (result.posts.length) {
    const now = new Date().toISOString()
    const { error: e2 } = await db.from('post_metrics').upsert(result.posts.map(p => ({ ...p, connection_id: conn.id, synced_at: now })))
    if (e2) return fail(`Couldn't save the posts: ${e2.message}`)
  }

  const nothing = !days.length && !result.posts.length
  const warning = result.warnings.length ? `${PLATFORM_NAME[conn.platform as Platform]} left some numbers out. ${result.warnings.join(' ')}` : null
  await db.from('social_connections').update({
    status: 'active',
    last_synced_at: new Date().toISOString(),
    last_error: nothing ? (warning ?? 'The platform returned no numbers.') : warning,
  }).eq('id', conn.id)
  return { ok: true, warnings: result.warnings, days: days.length, posts: result.posts.length }
}
