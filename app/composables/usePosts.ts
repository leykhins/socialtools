import type { TemplateKey } from '~~/shared/slides'
import { newSlide, themeFromBrand } from '~~/shared/slides'
import type { BrandKit } from '~~/shared/slides'

export function useClientPosts(clientId: MaybeRefOrGetter<string | null | undefined>) {
  const db = useDb()
  const key = computed(() => `posts:${toValue(clientId)}`)
  return useAsyncData(key, async () => {
    const id = toValue(clientId)
    if (!id) return { projects: [], posts: [] }
    const [projects, posts] = await Promise.all([
      db.from('projects').select('*').eq('client_id', id).order('created_at'),
      db.from('posts').select('*, slides(*)').eq('client_id', id).order('updated_at', { ascending: false }),
    ])
    return { projects: projects.data ?? [], posts: posts.data ?? [] }
  }, { watch: [key] })
}

const STARTER: Record<'carousel' | 'single', TemplateKey[]> = {
  carousel: ['cover', 'statement', 'list', 'cta'],
  single: ['statement'],
}

export async function createPost(opts: { projectId: string, format: 'carousel' | 'single', kit: BrandKit | null, title?: string, templates?: TemplateKey[] }) {
  const db = useDb()
  const { data: post, error } = await db.from('posts').insert({
    project_id: opts.projectId,
    client_id: '00000000-0000-0000-0000-000000000000', // replaced by the posts_set_client trigger
    title: opts.title ?? (opts.format === 'carousel' ? 'New carousel' : 'New post'),
    format: opts.format,
    size: 'portrait',
    theme: themeFromBrand(opts.kit) as never,
  }).select().single()
  if (error || !post) throw error ?? new Error('Post not created')
  const templates = opts.templates ?? STARTER[opts.format]
  await db.from('slides').insert(templates.map((t, i) => ({ post_id: post.id, ...newSlide(t, i) }) as never))
  return post
}
