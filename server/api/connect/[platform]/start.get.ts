import { randomBytes } from 'node:crypto'
import { META_SCOPES, metaConfig } from '../../../utils/social/meta'
import { linkedinConfig } from '../../../utils/social/linkedin'

/** Sends the user to Meta or LinkedIn to approve access for one client. */
export default defineEventHandler(async (event) => {
  const provider = getRouterParam(event, 'platform')
  if (provider !== 'meta' && provider !== 'linkedin') throw createError({ statusCode: 404, statusMessage: 'Unknown platform.' })
  const { db } = await requireUser(event)
  const clientId = String(getQuery(event).client ?? '')
  await requireClient(db, clientId)
  if (!providerReady(provider)) throw createError({ statusCode: 503, statusMessage: `Add the ${provider === 'meta' ? 'Meta app' : 'LinkedIn app'} credentials to .env first.` })

  const state = randomBytes(24).toString('base64url')
  const session = await connectSession(event)
  await session.update({ state, clientId, provider, pending: undefined })

  const redirect = callbackUrl(event, provider)
  if (provider === 'meta') {
    const { appId, apiVersion } = metaConfig()
    const q = new URLSearchParams({ client_id: appId, redirect_uri: redirect, state, scope: META_SCOPES.join(','), response_type: 'code' })
    return sendRedirect(event, `https://www.facebook.com/${apiVersion}/dialog/oauth?${q}`)
  }
  const { clientId: liId, scopes } = linkedinConfig()
  const q = new URLSearchParams({ response_type: 'code', client_id: liId, redirect_uri: redirect, state, scope: scopes })
  return sendRedirect(event, `https://www.linkedin.com/oauth/v2/authorization?${q}`)
})
