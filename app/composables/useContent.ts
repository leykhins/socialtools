import type { Database } from '~~/shared/types/database'

export type SourceRow = Pick<Database['public']['Tables']['sources']['Row'], 'id' | 'title' | 'kind' | 'url' | 'file_name' | 'word_count' | 'created_at'>

export interface GeneratedPostResult {
  title: string
  caption: string
  slides: ({ template: import('~~/shared/slides').TemplateKey } & Record<string, unknown>)[]
  model: string
}

export function useSources(clientId: MaybeRefOrGetter<string | null | undefined>) {
  const db = useDb()
  const key = computed(() => `sources:${toValue(clientId)}`)
  return useAsyncData(key, async () => {
    const id = toValue(clientId)
    if (!id) return [] as SourceRow[]
    const { data } = await db.from('sources').select('id, title, kind, url, file_name, word_count, created_at').eq('client_id', id).order('created_at', { ascending: false })
    return (data ?? []) as SourceRow[]
  }, { watch: [key], default: () => [] as SourceRow[] })
}

export function useAiStatus() {
  return useFetch('/api/ai/status', { key: 'ai-status', server: false, lazy: true })
}

/** Turns an $fetch error into the server's own message. */
export function errorMessage(e: unknown) {
  const err = e as { data?: { statusMessage?: string, message?: string }, statusMessage?: string, message?: string }
  return err.data?.statusMessage || err.data?.message || err.statusMessage || err.message || 'Something went wrong.'
}
