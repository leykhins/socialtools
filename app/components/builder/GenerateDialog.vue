<script setup lang="ts">
import { Sparkles } from '@lucide/vue'
import type { GeneratedPostResult } from '~/composables/useContent'

/**
 * Asks the AI for a post, from saved content or a written brief.
 * Emits the result; the parent decides whether it becomes a new post or replaces the current slides.
 */
const props = withDefaults(defineProps<{
  clientId: string
  clientSlug: string
  sourceId?: string | null
  format?: 'carousel' | 'single'
  submitLabel?: string
  warning?: string
}>(), { sourceId: null, format: 'carousel', submitLabel: 'Generate post', warning: '' })
const open = defineModel<boolean>('open', { default: false })
const emit = defineEmits<{ generated: [result: GeneratedPostResult, input: { sourceId: string | null, format: 'carousel' | 'single' }] }>()

const { data: sources } = useSources(() => props.clientId)
const { data: status } = useAiStatus()

const mode = ref<'source' | 'brief'>('source')
const sourceId = ref<string | null>(props.sourceId)
const brief = ref('')
const goal = ref('')
const format = ref<'carousel' | 'single'>(props.format)
const slideCount = ref(6)
const platform = ref<'any' | 'linkedin' | 'instagram' | 'facebook'>('any')
const busy = ref(false)
const error = ref('')

watch(open, (v) => {
  if (!v) return
  error.value = ''
  sourceId.value = props.sourceId ?? sourceId.value ?? sources.value[0]?.id ?? null
  mode.value = sources.value.length || props.sourceId ? 'source' : 'brief'
  format.value = props.format
})

const canSubmit = computed(() => !busy.value && status.value?.configured !== false && (mode.value === 'source' ? !!sourceId.value : brief.value.trim().length > 10))

async function submit() {
  busy.value = true
  error.value = ''
  try {
    const result = await $fetch<GeneratedPostResult>('/api/ai/generate-post', {
      method: 'POST',
      body: {
        clientId: props.clientId,
        sourceId: mode.value === 'source' ? sourceId.value : null,
        brief: mode.value === 'brief' ? brief.value : (brief.value.trim() || null),
        goal: goal.value.trim() || null,
        format: format.value,
        slideCount: slideCount.value,
        platform: platform.value,
      },
    })
    emit('generated', result, { sourceId: mode.value === 'source' ? sourceId.value : null, format: format.value })
    open.value = false
  }
  catch (e) {
    error.value = errorMessage(e)
  }
  finally {
    busy.value = false
  }
}
</script>

<template>
  <Dialog v-model:open="open">
    <DialogContent class="max-h-[90svh] overflow-y-auto sm:max-w-lg">
      <DialogHeader>
        <DialogTitle>Generate with AI</DialogTitle>
        <DialogDescription>Writes the slides and caption in the client's voice. You can edit everything afterwards.</DialogDescription>
      </DialogHeader>

      <div v-if="status && !status.configured" class="rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950">
        AI generation needs an API key. Add <code class="rounded bg-white/70 px-1">{{ status.keyEnv }}</code> to <code class="rounded bg-white/70 px-1">.env</code> and restart the dev server.
      </div>

      <form class="space-y-5" @submit.prevent="submit">
        <div class="grid grid-cols-2 rounded-md border border-input p-0.5 text-sm">
          <button type="button" class="rounded px-2 py-1.5" :class="mode === 'source' ? 'bg-fern-wash font-medium' : 'text-graphite'" :aria-pressed="mode === 'source'" @click="mode = 'source'">From saved content</button>
          <button type="button" class="rounded px-2 py-1.5" :class="mode === 'brief' ? 'bg-fern-wash font-medium' : 'text-graphite'" :aria-pressed="mode === 'brief'" @click="mode = 'brief'">From a brief</button>
        </div>

        <div v-if="mode === 'source'" class="space-y-1.5">
          <Label for="gen-src">Content to rework</Label>
          <NativeSelect v-if="sources.length" id="gen-src" v-model="sourceId" class="h-10 w-full">
            <option v-for="s in sources" :key="s.id" :value="s.id">{{ s.title }}</option>
          </NativeSelect>
          <p v-else class="text-sm text-muted-foreground">
            No saved content yet.
            <NuxtLink :to="`/c/${clientSlug}/content`" class="font-medium text-fern-deep hover:underline" @click="open = false">Add an article or file</NuxtLink>
            first, or switch to a brief.
          </p>
          <Textarea v-model="brief" rows="2" placeholder="Optional: angle to take, points to include or skip" class="mt-2" aria-label="Extra direction" />
        </div>
        <div v-else class="space-y-1.5">
          <Label for="gen-brief">Brief</Label>
          <Textarea id="gen-brief" v-model="brief" rows="5" placeholder="What the post is about, the key points, and anything to avoid." />
        </div>

        <div class="space-y-1.5">
          <Label for="gen-goal">Goal <span class="font-normal text-muted-foreground">(optional)</span></Label>
          <Input id="gen-goal" v-model="goal" placeholder="Get bookings for the spring open house" />
        </div>

        <div class="grid gap-4 sm:grid-cols-3">
          <div class="space-y-1.5">
            <Label for="gen-format">Format</Label>
            <NativeSelect id="gen-format" v-model="format" class="h-9 w-full">
              <option value="carousel">Carousel</option>
              <option value="single">Single post</option>
            </NativeSelect>
          </div>
          <div v-if="format === 'carousel'" class="space-y-1.5">
            <Label for="gen-count">Slides</Label>
            <NativeSelect id="gen-count" :model-value="String(slideCount)" class="h-9 w-full" @update:model-value="slideCount = Number($event)">
              <option v-for="n in [3, 4, 5, 6, 7, 8, 9, 10]" :key="n" :value="String(n)">{{ n }}</option>
            </NativeSelect>
          </div>
          <div class="space-y-1.5">
            <Label for="gen-platform">Mainly for</Label>
            <NativeSelect id="gen-platform" v-model="platform" class="h-9 w-full">
              <option value="any">Any platform</option>
              <option value="linkedin">LinkedIn</option>
              <option value="instagram">Instagram</option>
              <option value="facebook">Facebook</option>
            </NativeSelect>
          </div>
        </div>

        <p v-if="warning" class="text-sm text-muted-foreground">{{ warning }}</p>
        <p v-if="error" class="text-sm text-destructive" role="alert">{{ error }}</p>

        <DialogFooter>
          <Button type="submit" :disabled="!canSubmit">
            <Sparkles class="size-4" /> {{ busy ? 'Writing…' : submitLabel }}
          </Button>
        </DialogFooter>
      </form>
    </DialogContent>
  </Dialog>
</template>
