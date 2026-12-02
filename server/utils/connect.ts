import type { H3Event } from 'h3'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '~~/shared/types/database'

/** State for the connect flow: the OAuth state check, then the token waiting for the user to pick accounts. */
export interface ConnectState {
  state?: string
  clientId?: string
  provider?: 'meta' | 'linkedin'
  pending?: {
    provider: 'meta' | 'linkedin'
    clientId: string
    accessToken: string
    refreshToken: string | null
    expiresAt: string | null
  }
}

/** Sealed, http-only cookie that lasts 15 minutes. */
export function connectSession(event: H3Event) {
  return useSession<ConnectState>(event, { name: 'st-connect', password: appSecret(), maxAge: 15 * 60, cookie: { sameSite: 'lax', httpOnly: true, secure: !import.meta.dev } })
}

/** The client, if this user can reach it (row-level security decides). */
export async function requireClient(db: SupabaseClient<Database>, clientId: string) {
  const { data } = await db.from('clients').select('id, slug').eq('id', clientId).maybeSingle()
  if (!data) throw createError({ statusCode: 404, statusMessage: 'Client not found.' })
  return data
}

export function providerReady(provider: 'meta' | 'linkedin') {
  const rc = useRuntimeConfig()
  return provider === 'meta' ? !!(rc.meta.appId && rc.meta.appSecret) : !!(rc.linkedin.clientId && rc.linkedin.clientSecret)
}

export const callbackUrl = (event: H3Event, provider: 'meta' | 'linkedin') => `${getRequestURL(event).origin}/api/connect/${provider}/callback`
