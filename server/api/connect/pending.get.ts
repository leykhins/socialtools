import { metaAccounts } from '../../utils/social/meta'
import { linkedinAdminPages } from '../../utils/social/linkedin'
import type { Platform } from '../../utils/social/types'

interface PendingAccount { platform: Platform, externalId: string, name: string, handle: string | null, avatarUrl: string | null, connected: boolean }

/** Accounts the just-approved login can reach, for the user to pick from. Tokens stay on the server. */
export default defineEventHandler(async (event) => {
  const { db } = await requireUser(event)
  const session = await connectSession(event)
  const pending = session.data.pending
  if (!pending) return { provider: null, clientId: null, accounts: [] as PendingAccount[] }
  await requireClient(db, pending.clientId)

  let accounts: Omit<PendingAccount, 'connected'>[]
  try {
    accounts = pending.provider === 'meta'
      ? (await metaAccounts(pending.accessToken, true)).map(({ token: _token, ...a }) => a)
      : (await linkedinAdminPages(pending.accessToken)).map(a => ({ ...a, platform: 'linkedin' as const }))
  }
  catch (e) {
    throw createError({ statusCode: 502, statusMessage: (e as Error).message })
  }

  const { data: existing } = await db.from('social_connections').select('platform, external_id').eq('client_id', pending.clientId)
  const has = new Set((existing ?? []).map(c => `${c.platform}:${c.external_id}`))
  return {
    provider: pending.provider,
    clientId: pending.clientId,
    accounts: accounts.map(a => ({ ...a, connected: has.has(`${a.platform}:${a.externalId}`) })),
  }
})
