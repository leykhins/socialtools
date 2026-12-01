import { createHmac } from 'node:crypto'
import { metaErrorMessage } from '~~/shared/schemas/metric-source'

export type MetaPlatform = 'facebook' | 'instagram'
const PLATFORM_NAME: Record<MetaPlatform, string> = { facebook: 'Facebook', instagram: 'Instagram' }

/** Facebook needs the Page ID, Instagram the Instagram account ID; both use the Page access token. */
export async function isMetaConfigured(platform: MetaPlatform): Promise<boolean> {
  const { enabled, config } = await getIntegrationConfig('meta')
  if (!enabled || !config.pageAccessToken) return false
  return platform === 'facebook' ? !!config.pageId : !!config.igUserId
}

export async function metaConfigFor(platform: MetaPlatform) {
  const name = PLATFORM_NAME[platform]
  const cfg = await requireIntegration('meta', name, ['pageAccessToken'],
    'Add the Page access token in Admin > Connections under Facebook and Instagram.')
  const accountId = platform === 'facebook' ? cfg.pageId : cfg.igUserId
  if (!accountId)
    throw new Error(platform === 'facebook'
      ? 'Add the Facebook Page ID in Admin > Connections under Facebook and Instagram.'
      : 'Add the Instagram account ID in Admin > Connections under Facebook and Instagram.')
  return { cfg, accountId, name }
}

/**
 * GET a Graph API path for Facebook or Instagram. Signs the call with appsecret_proof when the
 * app secret is saved. `what` names the thing being read, for error messages.
 */
export async function metaGet<T = any>(platform: MetaPlatform, path: string, query: Record<string, string>, what: string): Promise<T> {
  const { cfg, name } = await metaConfigFor(platform)
  const params = new URLSearchParams({ ...query, access_token: cfg.pageAccessToken })
  if (cfg.appSecret)
    params.set('appsecret_proof', createHmac('sha256', cfg.appSecret).update(cfg.pageAccessToken).digest('hex'))
  const url = `https://graph.facebook.com/${cfg.apiVersion}${path.startsWith('/') ? path : `/${path}`}?${params}`
  let res: Response
  try {
    res = await fetch(url, { headers: { Accept: 'application/json' } })
  }
  catch (e) {
    throw new Error(`Couldn't reach ${name}: ${(e as Error).message}`)
  }
  const body = await res.json().catch(() => null)
  if (!res.ok || (body && (body as any).error)) throw new Error(metaErrorMessage(name, body, what))
  return body as T
}
