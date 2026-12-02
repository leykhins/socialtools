import { z } from 'zod'
import { metaGet } from '../../utils/social/meta'
import { linkedinClient } from '../../utils/social/linkedin'
import { saveConnection, serviceDb, syncConnection } from '../../utils/social/sync'
import { TokenError } from '../../utils/social/types'

const Body = z.object({
  clientId: z.string().uuid(),
  platform: z.enum(['linkedin', 'facebook', 'instagram']),
  externalId: z.string().trim().regex(/^\d+$/, 'Use the numeric ID.'),
  accessToken: z.string().trim().min(20).max(4000),
  refreshToken: z.string().trim().max(4000).optional(),
})

/**
 * Connects an account with a token pasted by hand, for when the agency app isn't set up yet
 * (for example a Page access token carried over from eos). Checks the token can read the account first.
 */
export default defineEventHandler(async (event) => {
  const { db } = await requireUser(event)
  const b = Body.parse(await readBody(event))
  await requireClient(db, b.clientId)

  let info: { name: string, handle: string | null, avatarUrl: string | null }
  try {
    if (b.platform === 'linkedin') {
      const get = linkedinClient({ accessToken: b.accessToken, refreshToken: null, onRenew: async () => {} })
      const org = await get<{ localizedName?: string, vanityName?: string }>(`/organizations/${b.externalId}`)
      info = { name: org.localizedName ?? `Page ${b.externalId}`, handle: org.vanityName ?? null, avatarUrl: null }
    }
    else if (b.platform === 'facebook') {
      const p = await metaGet<{ name?: string, picture?: { data?: { url?: string } } }>(b.accessToken, `/${b.externalId}`, { fields: 'name,picture{url}' }, 'the Page', { name: 'Facebook' })
      info = { name: p.name ?? `Page ${b.externalId}`, handle: null, avatarUrl: p.picture?.data?.url ?? null }
    }
    else {
      const a = await metaGet<{ name?: string, username?: string, profile_picture_url?: string }>(b.accessToken, `/${b.externalId}`, { fields: 'name,username,profile_picture_url' }, 'the account', { name: 'Instagram' })
      info = { name: a.name || a.username || `Account ${b.externalId}`, handle: a.username ?? null, avatarUrl: a.profile_picture_url ?? null }
    }
  }
  catch (e) {
    throw createError({ statusCode: e instanceof TokenError ? 401 : 400, statusMessage: (e as Error).message })
  }

  const service = serviceDb(event)
  const id = await saveConnection(service, {
    clientId: b.clientId, platform: b.platform, externalId: b.externalId, ...info,
    method: 'token', accessToken: b.accessToken, refreshToken: b.refreshToken || null, tokenExpiresAt: null,
  })
  const result = await syncConnection(service, id)
  return { id, name: info.name, ...result }
})
