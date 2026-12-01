import type { ProviderId, ZohoDataCentre } from '~~/shared/schemas/integrations'
import { DEFAULT_LINKEDIN_VERSION, DEFAULT_META_API_VERSION, ZOHO_DATA_CENTRES } from '~~/shared/schemas/integrations'

/**
 * Connection settings for third-party services. Values saved in Admin > Connections
 * (integration_settings + Supabase Vault) win; .env / runtimeConfig values are the fallback,
 * so existing env-based setups keep working.
 */

export interface MicrosoftConfig { tenantId: string, clientId: string, clientSecret: string }
export interface ZohoConfig { dataCentre: string, accountsUrl: string, apiUrl: string, clientId: string, clientSecret: string, refreshToken: string }
export interface MetaConfig { appId: string, appSecret: string, pageAccessToken: string, pageId: string, igUserId: string, apiVersion: string }
export interface LinkedInConfig { organizationId: string, clientId: string, clientSecret: string, accessToken: string, refreshToken: string, apiVersion: string }

interface ConfigMap { microsoft: MicrosoftConfig, zoho: ZohoConfig, meta: MetaConfig, linkedin: LinkedInConfig }

export interface Resolved<T> { enabled: boolean, config: T, source: 'admin' | 'env' | 'none' }

/** The credential whose presence in .env means "configured through env". */
const CORE_SECRET: Record<ProviderId, string> = {
  microsoft: 'clientSecret', zoho: 'refreshToken', meta: 'pageAccessToken', linkedin: 'accessToken',
}

const TTL_MS = 60_000
const cache = new Map<ProviderId, { at: number, value: Resolved<any> }>()

export function invalidateIntegrationConfig(provider?: ProviderId) {
  if (provider) cache.delete(provider)
  else cache.clear()
}

const s = (v: unknown) => (typeof v === 'string' ? v.trim() : v == null ? '' : String(v))
const pick = (...vals: unknown[]) => vals.map(s).find(v => v) ?? ''

async function loadStored(provider: ProviderId) {
  const db = serviceClient()
  const [{ data: row }, { data: secrets, error }] = await Promise.all([
    db.from('integration_settings').select('*').eq('provider', provider).maybeSingle(),
    db.rpc('get_integration_secrets', { p_provider: provider }),
  ])
  if (error) throw new Error(`Couldn't read saved connection secrets: ${error.message}`)
  return {
    row,
    settings: (row?.settings ?? {}) as Record<string, string>,
    secrets: (secrets ?? {}) as Record<string, string>,
  }
}

function zohoUrls(dataCentre: string, envAccounts: string, envApi: string) {
  const dc = ZOHO_DATA_CENTRES[dataCentre as ZohoDataCentre]
  if (dc) return { dataCentre, accountsUrl: dc.accountsUrl, apiUrl: dc.apiUrl }
  const match = Object.entries(ZOHO_DATA_CENTRES).find(([, d]) => d.accountsUrl === envAccounts)
  return { dataCentre: match?.[0] ?? 'ca', accountsUrl: envAccounts || ZOHO_DATA_CENTRES.ca.accountsUrl, apiUrl: envApi || ZOHO_DATA_CENTRES.ca.apiUrl }
}

function build<P extends ProviderId>(provider: P, st: Record<string, string>, sec: Record<string, string>): ConfigMap[P] {
  const rc = useRuntimeConfig() as any
  switch (provider) {
    case 'microsoft':
      return {
        tenantId: pick(st.tenantId, rc.graph?.tenantId),
        clientId: pick(st.clientId, rc.graph?.clientId),
        clientSecret: pick(sec.clientSecret, rc.graph?.clientSecret),
      } as ConfigMap[P]
    case 'zoho':
      return {
        ...zohoUrls(s(st.dataCentre), s(rc.zoho?.accountsUrl), s(rc.zoho?.apiUrl)),
        clientId: pick(st.clientId, rc.zoho?.clientId),
        clientSecret: pick(sec.clientSecret, rc.zoho?.clientSecret),
        refreshToken: pick(sec.refreshToken, rc.zoho?.refreshToken),
      } as ConfigMap[P]
    case 'meta':
      return {
        appId: pick(st.appId, rc.meta?.appId),
        appSecret: pick(sec.appSecret, rc.meta?.appSecret),
        pageAccessToken: pick(sec.pageAccessToken, rc.meta?.pageAccessToken),
        pageId: pick(st.pageId, rc.meta?.pageId),
        igUserId: pick(st.igUserId, rc.meta?.igUserId),
        apiVersion: pick(st.apiVersion, rc.meta?.apiVersion, DEFAULT_META_API_VERSION),
      } as ConfigMap[P]
    case 'linkedin':
      return {
        organizationId: pick(st.organizationId, rc.linkedin?.organizationId),
        clientId: pick(st.clientId, rc.linkedin?.clientId),
        clientSecret: pick(sec.clientSecret, rc.linkedin?.clientSecret),
        accessToken: pick(sec.accessToken, rc.linkedin?.accessToken),
        refreshToken: pick(sec.refreshToken, rc.linkedin?.refreshToken),
        apiVersion: pick(st.apiVersion, rc.linkedin?.apiVersion, DEFAULT_LINKEDIN_VERSION),
      } as ConfigMap[P]
  }
  throw new Error(`Unknown provider ${provider}`)
}

export async function getIntegrationConfig<P extends ProviderId>(provider: P): Promise<Resolved<ConfigMap[P]>> {
  const hit = cache.get(provider)
  if (hit && Date.now() - hit.at < TTL_MS) return hit.value
  let stored: Awaited<ReturnType<typeof loadStored>>
  try {
    stored = await loadStored(provider)
  }
  catch (e) {
    // If the settings store can't be read, fall back to env values rather than failing every sync.
    console.warn(`[integrations] ${(e as Error).message}`)
    stored = { row: null, settings: {}, secrets: {} }
  }
  const config = build(provider, stored.settings, stored.secrets)
  const hasStored = !!stored.row || Object.keys(stored.secrets).length > 0
  const envOnly = build(provider, {}, {}) as unknown as Record<string, string>
  const value: Resolved<ConfigMap[P]> = {
    enabled: stored.row ? stored.row.enabled : true,
    config,
    source: hasStored ? 'admin' : envOnly[CORE_SECRET[provider]] ? 'env' : 'none',
  }
  cache.set(provider, { at: Date.now(), value })
  return value
}

/** Save a renewed secret (for example a refreshed LinkedIn access token) and drop the cache. */
export async function storeIntegrationSecret(provider: ProviderId, key: string, value: string) {
  const { error } = await serviceClient().rpc('set_integration_secret', { p_provider: provider, p_key: key, p_value: value })
  if (error) throw new Error(`Couldn't save the renewed ${key}: ${error.message}`)
  invalidateIntegrationConfig(provider)
}

const NOT_ENABLED = (name: string) =>
  `${name} is turned off in Admin > Connections. Turn it on to pull these numbers.`

/** Config for a provider that must be enabled and complete; throws a user-readable error otherwise. */
export async function requireIntegration<P extends ProviderId>(provider: P, name: string, required: (keyof ConfigMap[P])[], missingHelp: string): Promise<ConfigMap[P]> {
  const r = await getIntegrationConfig(provider)
  if (!r.enabled) throw new Error(NOT_ENABLED(name))
  const missing = required.filter(k => !r.config[k])
  if (missing.length) throw new Error(`${name} isn't connected. ${missingHelp}`)
  return r.config
}
