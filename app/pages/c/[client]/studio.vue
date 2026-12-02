<script setup lang="ts">
import { toast } from 'vue-sonner'
import { Plus, Sparkles } from '@lucide/vue'
import type { GeneratedPostResult } from '~/composables/useContent'

const db = useDb()
const route = useRoute()
const router = useRouter()
await useWorkspace()
const client = useCurrentClient()
const { data: brand } = await useBrand(() => client.value?.id)
const { data, refresh } = await useClientPosts(() => client.value?.id)

const projectId = computed<string | null>({
  get: () => (route.query.project as string) || null,
  set: v => router.replace({ query: v ? { project: v } : {} }),
})
const posts = computed(() => (data.value?.posts ?? []).filter(p => !projectId.value || p.project_id === projectId.value))
const countFor = (id: string) => data.value?.posts.filter(p => p.project_id === id).length ?? 0

// New project
const projectOpen = ref(false)
const projectName = ref('')
const projectDescription = ref('')
async function addProject() {
  if (!client.value || !projectName.value.trim()) return
  const { data: p, error } = await db.from('projects').insert({ client_id: client.value.id, name: projectName.value.trim(), description: projectDescription.value.trim() || null }).select().single()
  if (error) return toast.error(error.message)
  projectOpen.value = false
  projectName.value = ''
  projectDescription.value = ''
  await refresh()
  projectId.value = p.id
  toast.success(`Created ${p.name}`)
}

// New post
const creating = ref(false)
async function newPost(format: 'carousel' | 'single') {
  const target = projectId.value ?? data.value?.projects[0]?.id
  if (!target || !client.value) return toast.error('Create a project first.')
  creating.value = true
  try {
    const post = await createPost({ projectId: target, format, kit: brand.value?.kit ?? null })
    await navigateTo(`/c/${client.value.slug}/posts/${post.id}`)
  }
  catch (e) {
    toast.error(`Couldn't create the post: ${(e as Error).message}`)
  }
  finally {
    creating.value = false
  }
}

// Generate with AI
const genOpen = ref(false)
async function onGenerated(result: GeneratedPostResult, input: { sourceId: string | null, format: 'carousel' | 'single' }) {
  const target = projectId.value ?? data.value?.projects[0]?.id
  if (!target || !client.value) return toast.error('Create a project first.')
  try {
    const post = await createGeneratedPost({ projectId: target, kit: brand.value?.kit ?? null, result, sourceId: input.sourceId, format: input.format })
    toast.success('Post generated')
    await navigateTo(`/c/${client.value.slug}/posts/${post.id}`)
  }
  catch (e) { toast.error(errorMessage(e)) }
}
</script>

<template>
  <div v-if="client">
    <PageHeader title="Studio" :description="`Carousels and posts for ${client.name}, grouped by project.`">
      <Button variant="outline" :disabled="creating" @click="genOpen = true"><Sparkles class="size-4" /> Generate with AI</Button>
      <Button variant="outline" :disabled="creating" @click="newPost('single')">New single post</Button>
      <Button :disabled="creating" @click="newPost('carousel')"><Plus class="size-4" /> New carousel</Button>
    </PageHeader>

    <div class="mb-8 flex flex-wrap items-center gap-2" role="tablist" aria-label="Projects">
      <button
        role="tab" :aria-selected="!projectId"
        class="rounded-full border px-3.5 py-1.5 text-sm transition-colors"
        :class="!projectId ? 'border-fern bg-fern-wash font-medium text-slate' : 'border-border bg-sheet text-graphite hover:text-slate'"
        @click="projectId = null"
      >
        All posts <span class="num ml-1 text-muted-foreground">{{ data?.posts.length ?? 0 }}</span>
      </button>
      <button
        v-for="p in data?.projects" :key="p.id" role="tab" :aria-selected="projectId === p.id" :title="p.description ?? undefined"
        class="rounded-full border px-3.5 py-1.5 text-sm transition-colors"
        :class="projectId === p.id ? 'border-fern bg-fern-wash font-medium text-slate' : 'border-border bg-sheet text-graphite hover:text-slate'"
        @click="projectId = p.id"
      >
        {{ p.name }} <span class="num ml-1 text-muted-foreground">{{ countFor(p.id) }}</span>
      </button>
      <Dialog v-model:open="projectOpen">
        <DialogTrigger as-child>
          <button class="rounded-full border border-dashed border-graphite/40 px-3.5 py-1.5 text-sm text-graphite hover:border-fern hover:text-slate">New project</button>
        </DialogTrigger>
        <DialogContent class="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>New project</DialogTitle>
            <DialogDescription>A campaign or content series, like a product launch or a monthly tips series.</DialogDescription>
          </DialogHeader>
          <form class="space-y-4" @submit.prevent="addProject">
            <div class="space-y-1.5">
              <Label for="pname">Name</Label>
              <Input id="pname" v-model="projectName" placeholder="Spring open house" required />
            </div>
            <div class="space-y-1.5">
              <Label for="pdesc">Description <span class="font-normal text-muted-foreground">(optional)</span></Label>
              <Textarea id="pdesc" v-model="projectDescription" rows="2" />
            </div>
            <DialogFooter>
              <Button type="submit" :disabled="!projectName.trim()">Create project</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>

    <div v-if="posts.length" class="flex flex-wrap gap-x-8 gap-y-10">
      <PostThumb v-for="p in posts" :key="p.id" :post="p" :client-slug="client.slug" :brand="brand" :width="210" />
    </div>
    <div v-else class="max-w-md py-10">
      <h2>No posts here yet</h2>
      <p class="mt-1.5 text-sm text-muted-foreground">Start a carousel and it opens with four slides in {{ client.name }}'s colours and fonts.</p>
      <Button class="mt-5" :disabled="creating" @click="newPost('carousel')">New carousel</Button>
    </div>
    <GenerateDialog v-model:open="genOpen" :client-id="client.id" :client-slug="client.slug" @generated="onGenerated" />
  </div>
</template>
