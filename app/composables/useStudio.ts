import type { Database } from '~~/shared/types/database'
import type { BrandKit } from '~~/shared/slides'

export type ClientRow = Database['public']['Tables']['clients']['Row']
export type ProjectRow = Database['public']['Tables']['projects']['Row']
export type PostRow = Database['public']['Tables']['posts']['Row']
export type SlideRow = Database['public']['Tables']['slides']['Row']
export type AssetRow = Database['public']['Tables']['assets']['Row']
export type FontRow = Database['public']['Tables']['fonts']['Row']

export const useDb = () => useSupabaseClient<Database>()

/** The signed-in user's workspace and its clients. */
export function useWorkspace() {
  const db = useDb()
  return useAsyncData('workspace', async () => {
    const { data: membership } = await db.from('workspace_members').select('workspace_id, workspaces(name)').limit(1).maybeSingle()
    if (!membership) return { id: null as string | null, name: '', clients: [] as ClientRow[] }
    const { data: clients } = await db.from('clients').select('*').eq('workspace_id', membership.workspace_id).order('name')
    return {
      id: membership.workspace_id as string | null,
      name: (membership.workspaces as { name: string } | null)?.name ?? 'My studio',
      clients: clients ?? [],
    }
  })
}

/** The client named in the URL (/c/<slug>/...). */
export function useCurrentClient() {
  const route = useRoute()
  const { data } = useWorkspace()
  return computed(() => {
    const slug = route.params.client as string | undefined
    return data.value?.clients.find(c => c.slug === slug) ?? null
  })
}

export function slugify(s: string) {
  return s.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 48) || 'client'
}

export function publicUrl(path: string | null | undefined) {
  if (!path) return null
  return useDb().storage.from('brand').getPublicUrl(path).data.publicUrl
}

/** Brand kit, fonts and assets for one client, loaded together because the builder needs all three. */
export function useBrand(clientId: MaybeRefOrGetter<string | null | undefined>) {
  const db = useDb()
  const key = computed(() => `brand:${toValue(clientId)}`)
  return useAsyncData(key, async () => {
    const id = toValue(clientId)
    if (!id) return null
    const [kit, fonts, assets] = await Promise.all([
      db.from('brand_kits').select('*').eq('client_id', id).maybeSingle(),
      db.from('fonts').select('*').eq('client_id', id).order('family'),
      db.from('assets').select('*').eq('client_id', id).order('created_at', { ascending: false }),
    ])
    return {
      kit: (kit.data as unknown as BrandKit | null),
      fonts: fonts.data ?? [],
      assets: assets.data ?? [],
    }
  }, { watch: [key] })
}
