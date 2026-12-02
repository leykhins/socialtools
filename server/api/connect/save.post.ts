import { z } from 'zod'
import { metaAccounts } from '../../utils/social/meta'
import { linkedinAdminPages } from '../../utils/social/linkedin'
import { saveConnection, serviceDb, syncConnection } from '../../utils/social/sync'

const Body = z.object({
  clientId: z.string().uuid(),
  accounts: z.array(z.object({ platform: z.enum(['linkedin', 'facebook', 'instagram']), externalId: z.string().min(1) })).min(1).max(30),
})

/** Connects the accounts the user picked, then pulls their first 90 days. */
export default defineEventHandler(async (event) => {
  const { db } = await requireUser(event)
  const body = Body.parse(await readBody(event))
  await requireClient(db, body.clientId)
  const session = await connectSession(event)
  const pending = session.data.pending
  if (!pending || pending.clientId !== body.clientId)
    throw createError({ statusCode: 410, statusMessage: 'The approval expired. Connect the account again.' })

  const want = new Set(body.accounts.map(a => `${a.platform}:${a.externalId}`))
  const service = serviceDb(event)
  const ids: string[] = []

  if (pending.provider === 'meta') {
    // Each Page has its own token; Instagram accounts use their Page's.
    for (const a of await metaAccounts(pending.accessToken, true)) {
      if (!want.has(`${a.platform}:${a.externalId}`)) continue
      ids.push(await saveConnection(service, {
        clientId: body.clientId, platform: a.platform, externalId: a.externalId, name: a.name, handle: a.handle, avatarUrl: a.avatarUrl,
        method: 'oauth', accessToken: a.token, refreshToken: null, tokenExpiresAt: null,
      }))
    }
  }
  else {
    for (const a of await linkedinAdminPages(pending.accessToken)) {
      if (!want.has(`linkedin:${a.externalId}`)) continue
      ids.push(await saveConnection(service, {
        clientId: body.clientId, platform: 'linkedin', externalId: a.externalId, name: a.name, handle: a.handle, avatarUrl: a.avatarUrl,
        method: 'oauth', accessToken: pending.accessToken, refreshToken: pending.refreshToken, tokenExpiresAt: pending.expiresAt,
      }))
    }
  }
  await session.clear()

  const results = await Promise.all(ids.map(id => syncConnection(service, id)))
  return { connected: ids.length, synced: results.filter(r => r.ok).length, errors: results.filter(r => !r.ok).map(r => r.error) }
})
