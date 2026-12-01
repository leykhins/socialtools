import { linkedinErrorMessage } from '~~/shared/schemas/metric-source'

const API = 'https://api.linkedin.com/rest'

export async function isLinkedInConfigured(): Promise<boolean> {
  const { enabled, config } = await getIntegrationConfig('linkedin')
  return enabled && !!(config.accessToken && config.organizationId)
}

async function linkedinConfig() {
  return requireIntegration('linkedin', 'LinkedIn', ['accessToken', 'organizationId'],
    'Add the organization ID and an access token in Admin > Connections under LinkedIn.')
}

/** Renew the access token with the refresh token, and save the new tokens to the Vault. */
async function refreshLinkedInToken(): Promise<string | null> {
  const cfg = await linkedinConfig()
  if (!cfg.refreshToken || !cfg.clientId || !cfg.clientSecret) return null
  const res = await fetch('https://www.linkedin.com/oauth/v2/accessToken', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'refresh_token',
      refresh_token: cfg.refreshToken,
      client_id: cfg.clientId,
      client_secret: cfg.clientSecret,
    }),
  })
  const body = await res.json().catch(() => null) as { access_token?: string, refresh_token?: string, error_description?: string } | null
  if (!res.ok || !body?.access_token)
    throw new Error(`LinkedIn couldn't renew the access token${body?.error_description ? `: ${body.error_description}` : ''}. Save a new access token in Admin > Connections.`)
  await storeIntegrationSecret('linkedin', 'accessToken', body.access_token)
  if (body.refresh_token && body.refresh_token !== cfg.refreshToken)
    await storeIntegrationSecret('linkedin', 'refreshToken', body.refresh_token)
  return body.access_token
}

/**
 * GET a LinkedIn REST path. `pathAndQuery` is sent as written, because Rest.li 2.0 values such as
 * timeIntervals=(timeRange:(...)) must not be percent-encoded. Encode URNs before passing them in.
 * Retries once with a renewed token when LinkedIn says the token has expired.
 */
export async function linkedinGet<T = any>(pathAndQuery: string): Promise<T> {
  const cfg = await linkedinConfig()
  const call = (token: string) => fetch(`${API}${pathAndQuery.startsWith('/') ? pathAndQuery : `/${pathAndQuery}`}`, {
    headers: {
      'Authorization': `Bearer ${token}`,
      'LinkedIn-Version': cfg.apiVersion,
      'X-Restli-Protocol-Version': '2.0.0',
      'Accept': 'application/json',
    },
  })
  let res: Response
  try {
    res = await call(cfg.accessToken)
    if (res.status === 401) {
      const renewed = await refreshLinkedInToken()
      if (renewed) res = await call(renewed)
    }
  }
  catch (e) {
    throw new Error((e as Error).message.startsWith('LinkedIn') ? (e as Error).message : `Couldn't reach LinkedIn: ${(e as Error).message}`)
  }
  const body = await res.json().catch(() => null)
  if (!res.ok) throw new Error(linkedinErrorMessage(res.status, body))
  return body as T
}

export async function linkedinOrgId() {
  return (await linkedinConfig()).organizationId
}
