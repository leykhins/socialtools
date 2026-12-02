import type { AiProvider } from './types'
import { AiNotConfiguredError } from './types'
import { anthropicProvider } from './anthropic'

export * from './types'

interface ProviderInfo { id: string, label: string, configured: boolean, keyEnv: string }

/** Which providers exist and whether each has credentials. Add new providers here. */
export function aiProviders(): ProviderInfo[] {
  const config = useRuntimeConfig()
  return [
    { id: 'anthropic', label: 'Claude', configured: !!(config.ai.anthropicApiKey || process.env.ANTHROPIC_API_KEY), keyEnv: 'NUXT_AI_ANTHROPIC_API_KEY' },
  ]
}

export function useAi(): AiProvider {
  const config = useRuntimeConfig()
  const id = config.ai.provider || 'anthropic'
  const info = aiProviders().find(p => p.id === id)
  if (!info?.configured) throw new AiNotConfiguredError(`Add an API key for ${info?.label ?? id} to use AI features (${info?.keyEnv ?? 'see README'}).`)
  switch (id) {
    case 'anthropic':
    default:
      return anthropicProvider(config.ai.anthropicApiKey || undefined)
  }
}
