import { metaUserToken } from '../../../utils/social/meta'
import { linkedinTokens } from '../../../utils/social/linkedin'

/**
 * Meta or LinkedIn sends the user back here. The token waits in the sealed cookie
 * while the user picks which Pages and accounts to connect.
 */
export default defineEventHandler(async (event) => {
  const provider = getRouterParam(event, 'platform')
  if (provider !== 'meta' && provider !== 'linkedin') throw createError({ statusCode: 404, statusMessage: 'Unknown platform.' })
  const { db } = await requireUser(event)
  const session = await connectSession(event)
  const { state, clientId } = session.data
  const q = getQuery(event)
  const client = clientId ? await requireClient(db, clientId) : null
  const back = (params: Record<string, string>) => sendRedirect(event, client ? `/c/${client.slug}/accounts?${new URLSearchParams(params)}` : '/')

  if (!client || !state || q.state !== state || session.data.provider !== provider)
    return back({ error: 'The connection request expired or didn\'t match. Try connecting again.' })
  if (q.error || !q.code)
    return back({ error: String(q.error_description ?? q.error ?? 'Access wasn\'t granted.').replace(/\+/g, ' ') })

  try {
    const code = String(q.code)
    const redirect = callbackUrl(event, provider)
    const tokens = provider === 'meta'
      ? { accessToken: await metaUserToken(code, redirect), refreshToken: null, expiresAt: null }
      : await linkedinTokens({ grant_type: 'authorization_code', code, redirect_uri: redirect })
    await session.update({ state: undefined, pending: { provider, clientId: client.id, ...tokens } })
    return back({ pick: provider })
  }
  catch (e) {
    return back({ error: (e as Error).message })
  }
})
