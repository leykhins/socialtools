import { aiProviders } from '~~/server/utils/ai'

export default defineEventHandler(async (event) => {
  await requireUser(event)
  const config = useRuntimeConfig()
  const providers = aiProviders()
  const active = providers.find(p => p.id === (config.ai.provider || 'anthropic')) ?? providers[0]!
  return { provider: active.id, label: active.label, configured: active.configured, keyEnv: active.keyEnv }
})
