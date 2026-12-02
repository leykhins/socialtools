<script setup lang="ts">
import { toast } from 'vue-sonner'
import { FileText, Globe, Sparkles, Trash2, Type } from '@lucide/vue'
import { formatDistanceToNow } from 'date-fns'
import type { GeneratedPostResult } from '~/composables/useContent'

await useWorkspace()
const db = useDb()
const client = useCurrentClient()
const { data: brand } = await useBrand(() => client.value?.id)
const { data: sources, refresh } = await useSources(() => client.value?.id)
const { data: posts } = await useClientPosts(() => client.value?.id)

// ---- Add content ---------------------------------------------------------

const addMode = ref<'url' | 'text' | 'file'>('url')
const url = ref('')
const textTitle = ref('')
const text = ref('')
const file = ref<File | null>(null)
const busy = ref(false)

async function add() {
  if (!client.value) return
  busy.value = true
  try {
    if (addMode.value === 'url') {
      await $fetch('/api/sources/url', { method: 'POST', body: { clientId: client.value.id, url: url.value } })
      url.value = ''
    }
    else if (addMode.value === 'text') {
      const body = text.value.trim()
      const { error } = await db.from('sources').insert({ client_id: client.value.id, kind: 'text', title: textTitle.value.trim() || body.slice(0, 60), body: body.slice(0, 60_000), word_count: body.split(/\s+/).length })
      if (error) throw error
      text.value = ''
      textTitle.value = ''
    }
    else if (file.value) {
      const form = new FormData()
      form.append('clientId', client.value.id)
      form.append('file', file.value)
      await $fetch('/api/sources/file', { method: 'POST', body: form })
      file.value = null
    }
    await refresh()
    toast.success('Saved to content')
  }
  catch (e) {
    toast.error(errorMessage(e))
  }
  finally {
    busy.value = false
  }
}

const canAdd = computed(() => !busy.value && (addMode.value === 'url' ? url.value.trim().length > 4 : addMode.value === 'text' ? text.value.trim().length > 50 : !!file.value))

// ---- Read and delete --------------------------------------------------------

const openId = ref<string | null>(null)
const bodies = ref<Record<string, string>>({})
async function toggle(id: string) {
  openId.value = openId.value === id ? null : id
  if (openId.value && !bodies.value[id]) {
    const { data } = await db.from('sources').select('body').eq('id', id).single()
    bodies.value[id] = data?.body ?? ''
  }
}

async function remove(id: string, title: string) {
  if (!confirm(`Delete "${title}" from saved content? Posts made from it are kept.`)) return
  const { error } = await db.from('sources').delete().eq('id', id)
  if (error) return toast.error(error.message)
  await refresh()
  toast.success('Deleted')
}

const usedIn = (id: string) => posts.value?.posts.filter(p => p.source_id === id).length ?? 0

// ---- Generate ----------------------------------------------------------------

const genOpen = ref(false)
const genSource = ref<string | null>(null)
function generateFrom(id: string) {
  genSource.value = id
  genOpen.value = true
}

async function onGenerated(result: GeneratedPostResult, input: { sourceId: string | null, format: 'carousel' | 'single' }) {
  const projectId = posts.value?.projects[0]?.id
  if (!projectId || !client.value) return toast.error('Create a project in the studio first.')
  try {
    const post = await createGeneratedPost({ projectId, kit: brand.value?.kit ?? null, result, sourceId: input.sourceId, format: input.format })
    toast.success('Post generated')
    await navigateTo(`/c/${client.value.slug}/posts/${post.id}`)
  }
  catch (e) { toast.error(errorMessage(e)) }
}

const kindIcon = { url: Globe, text: Type, file: FileText }
</script>

<template>
  <div v-if="client">
    <PageHeader title="Content" :description="`Articles, notes and documents to turn into posts for ${client.name}. Save something once and reuse it for as many posts as you like.`" />

    <div class="grid gap-8 xl:grid-cols-[minmax(0,1fr)_380px]">
      <section aria-label="Saved content">
        <ul v-if="sources.length" class="sheet divide-y divide-border/70">
          <li v-for="s in sources" :key="s.id">
            <div class="flex items-start gap-3 px-5 py-4">
              <component :is="kindIcon[s.kind as keyof typeof kindIcon]" class="mt-0.5 size-4 shrink-0 text-graphite" />
              <button class="min-w-0 flex-1 text-left" :aria-expanded="openId === s.id" @click="toggle(s.id)">
                <span class="block truncate font-medium text-slate">{{ s.title }}</span>
                <span class="mt-0.5 flex flex-wrap gap-x-3 text-xs text-muted-foreground">
                  <span class="num">{{ s.word_count.toLocaleString('en-CA') }} words</span>
                  <span v-if="s.url" class="max-w-64 truncate">{{ s.url.replace(/^https?:\/\/(www\.)?/, '') }}</span>
                  <span v-else-if="s.file_name">{{ s.file_name }}</span>
                  <span>Added {{ formatDistanceToNow(new Date(s.created_at), { addSuffix: true }) }}</span>
                  <span v-if="usedIn(s.id)" class="text-fern-deep">Used in {{ usedIn(s.id) }} {{ usedIn(s.id) === 1 ? 'post' : 'posts' }}</span>
                </span>
              </button>
              <Button size="sm" variant="outline" @click="generateFrom(s.id)"><Sparkles class="size-4" /> Make a post</Button>
              <Button size="icon" variant="ghost" class="size-8" :aria-label="`Delete ${s.title}`" @click="remove(s.id, s.title)"><Trash2 class="size-4" /></Button>
            </div>
            <div v-if="openId === s.id" class="border-t border-border/70 bg-white px-5 py-4">
              <p class="max-h-80 max-w-[70ch] overflow-y-auto whitespace-pre-line text-sm leading-relaxed text-graphite">{{ bodies[s.id] ?? 'Loading…' }}</p>
            </div>
          </li>
        </ul>
        <div v-else class="max-w-md py-6">
          <h2>Nothing saved yet</h2>
          <p class="mt-1.5 text-sm text-muted-foreground">Paste a link to a blog post or article, paste some text, or upload a PDF or Word file. The AI turns it into carousels and posts in {{ client.name }}'s voice.</p>
        </div>
      </section>

      <aside class="sheet self-start p-5 xl:sticky xl:top-8">
        <h2>Add content</h2>
        <div class="mt-4 grid grid-cols-3 rounded-md border border-input p-0.5 text-sm" role="tablist">
          <button v-for="m in (['url', 'text', 'file'] as const)" :key="m" role="tab" :aria-selected="addMode === m" class="rounded px-2 py-1.5"
                  :class="addMode === m ? 'bg-fern-wash font-medium' : 'text-graphite'" @click="addMode = m">
            {{ { url: 'Link', text: 'Text', file: 'File' }[m] }}
          </button>
        </div>
        <form class="mt-4 space-y-4" @submit.prevent="add">
          <div v-if="addMode === 'url'" class="space-y-1.5">
            <Label for="src-url">Article or blog post link</Label>
            <Input id="src-url" v-model="url" type="url" placeholder="https://example.com/blog/post" />
            <p class="text-xs text-muted-foreground">Keeps the article text and drops menus and ads.</p>
          </div>
          <template v-else-if="addMode === 'text'">
            <div class="space-y-1.5">
              <Label for="src-title">Title <span class="font-normal text-muted-foreground">(optional)</span></Label>
              <Input id="src-title" v-model="textTitle" />
            </div>
            <div class="space-y-1.5">
              <Label for="src-text">Text</Label>
              <Textarea id="src-text" v-model="text" rows="8" placeholder="Paste an article, newsletter, case study or notes." />
            </div>
          </template>
          <div v-else class="space-y-1.5">
            <Label for="src-file">PDF, Word, text or Markdown file</Label>
            <Input id="src-file" type="file" accept=".pdf,.docx,.txt,.md" @change="file = ($event.target as HTMLInputElement).files?.[0] ?? null" />
            <p class="text-xs text-muted-foreground">Up to 20 MB. Scanned PDFs without a text layer can't be read.</p>
          </div>
          <Button type="submit" class="w-full" :disabled="!canAdd">{{ busy ? 'Saving…' : 'Save content' }}</Button>
        </form>
      </aside>
    </div>

    <GenerateDialog v-model:open="genOpen" :client-id="client!.id" :client-slug="client!.slug" :source-id="genSource" @generated="onGenerated" />
  </div>
</template>
