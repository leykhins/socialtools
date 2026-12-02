/** Which ways of connecting accounts are set up on this server. */
export default defineEventHandler(async (event) => {
  await requireUser(event)
  const rc = useRuntimeConfig()
  return {
    secretKey: String(rc.secretKey ?? '').length >= 32,
    meta: providerReady('meta'),
    linkedin: providerReady('linkedin'),
    env: { meta: ['NUXT_META_APP_ID', 'NUXT_META_APP_SECRET'], linkedin: ['NUXT_LINKEDIN_CLIENT_ID', 'NUXT_LINKEDIN_CLIENT_SECRET'], secretKey: 'NUXT_SECRET_KEY' },
  }
})
