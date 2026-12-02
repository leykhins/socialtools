<script setup lang="ts">
import { ChevronsUpDown, Search } from '@lucide/vue'
import type { FontChoice } from '~~/shared/slides'
import type { FontRow } from '~/composables/useStudio'
import type { PreviewFont } from '~/composables/useFontPreview'

interface CatalogFont { id: string, family: string, category: string, weights: number[], source: 'fontsource' | 'fontshare' }

/**
 * Pick a font from the client's saved fonts, the Fontsource / Fontshare catalogue, or an upload.
 * Choosing a catalogue font saves it to the client so it shows up in the builder.
 */
const props = defineProps<{ clientId: string, fonts: FontRow[], label: string }>()
const model = defineModel<FontChoice>({ required: true })
const emit = defineEmits<{ added: [] }>()

const db = useDb()
const { ensure } = useFontLoader()
const open = ref(false)
const search = ref('')
const q = refDebounced(search, 250)
const source = ref<'all' | 'fontsource' | 'fontshare'>('all')

const { data: results, pending } = useFetch<CatalogFont[]>('/api/fonts/catalog', {
  query: { q, source },
  default: () => [],
  lazy: true,
  server: false,
})

const current = computed(() => props.fonts.find(f => f.family === model.value.family))
const weights = computed(() => current.value?.weights?.length ? current.value.weights : [400, 700])

watch(model, v => ensure(v, props.fonts), { immediate: true, deep: true })

async function choose(f: CatalogFont) {
  const { error } = await db.from('fonts').upsert({
    client_id: props.clientId,
    family: f.family,
    source: f.source,
    category: f.category,
    weights: f.weights,
    external_id: f.id,
  }, { onConflict: 'client_id,family' })
  if (error) return
  const weight = f.weights.includes(model.value.weight) ? model.value.weight : (f.weights.find(w => w >= 400) ?? f.weights[0]!)
  model.value = { family: f.family, source: f.source, weight }
  emit('added')
  open.value = false
}

function chooseSaved(f: FontRow) {
  const w = f.weights.includes(model.value.weight) ? model.value.weight : (f.weights.find(x => x >= 400) ?? f.weights[0] ?? 400)
  model.value = { family: f.family, source: f.source as FontChoice['source'], weight: w }
  open.value = false
}

const sourceLabel = (s: string) => ({ fontsource: 'Google', fontshare: 'Fontshare', upload: 'Uploaded', system: 'System' }[s] ?? s)

// Load each font's preview as its row scrolls into view.
const list = ref<HTMLElement | null>(null)
let io: IntersectionObserver | null = null
const queued = new WeakMap<Element, PreviewFont>()
const vPreview = {
  mounted(el: HTMLElement, b: { value: PreviewFont }) {
    queued.set(el, b.value)
    if (!io) {
      io = new IntersectionObserver((entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue
          const f = queued.get(e.target)
          if (f) loadPreview(f)
          io?.unobserve(e.target)
        }
      }, { root: list.value, rootMargin: '120px' })
    }
    io.observe(el)
  },
  unmounted(el: HTMLElement) { io?.unobserve(el) },
}
watch(open, (v) => { if (!v) { io?.disconnect(); io = null } })
onBeforeUnmount(() => io?.disconnect())
const savedPreview = (f: FontRow): PreviewFont => ({ family: f.family, source: f.source, weights: f.weights, slug: f.external_id, files: f.files })
const catalogPreview = (f: CatalogFont): PreviewFont => ({ family: f.family, source: f.source, weights: f.weights, slug: f.id })
</script>

<template>
  <div class="space-y-1.5">
    <Label>{{ label }}</Label>
    <div class="flex gap-2">
      <Popover v-model:open="open">
        <PopoverTrigger as-child>
          <button class="flex h-10 min-w-0 flex-1 items-center justify-between gap-2 rounded-md border border-input bg-white px-3 text-left">
            <span class="truncate text-[15px]" :style="{ fontFamily: fontStack(model.family), fontWeight: model.weight }">{{ model.family }}</span>
            <ChevronsUpDown class="size-4 shrink-0 text-muted-foreground" />
          </button>
        </PopoverTrigger>
        <PopoverContent align="start" class="w-80 p-0">
          <div class="border-b p-2">
            <div class="flex items-center gap-2 rounded-md border border-input px-2">
              <Search class="size-4 text-muted-foreground" />
              <input v-model="search" class="h-9 flex-1 bg-transparent text-sm outline-none" placeholder="Search fonts" aria-label="Search fonts">
            </div>
            <div class="mt-2 flex gap-1 text-xs">
              <button v-for="s in (['all', 'fontsource', 'fontshare'] as const)" :key="s" class="rounded px-2 py-1" :class="source === s ? 'bg-fern-wash font-medium text-slate' : 'text-graphite hover:bg-muted'" @click="source = s">
                {{ s === 'all' ? 'All' : sourceLabel(s) }}
              </button>
            </div>
          </div>
          <div ref="list" class="max-h-80 overflow-y-auto p-1">
            <template v-if="fonts.length && !search">
              <p class="px-2 pb-1 pt-2 text-xs text-muted-foreground">Saved for this client</p>
              <button v-for="f in fonts" :key="f.id" v-preview="savedPreview(f)" class="flex w-full items-center justify-between gap-3 rounded px-2 py-1.5 text-left hover:bg-muted" @click="chooseSaved(f)">
                <span class="truncate text-[17px] leading-snug" :style="{ fontFamily: previewStack(savedPreview(f)) }">{{ f.family }}</span>
                <span class="shrink-0 text-xs text-muted-foreground">{{ categoryLabel(f.category) || sourceLabel(f.source) }}</span>
              </button>
              <p class="px-2 pb-1 pt-3 text-xs text-muted-foreground">Catalogue</p>
            </template>
            <p v-if="pending" class="px-2 py-3 text-sm text-muted-foreground">Searching…</p>
            <button v-for="f in results" :key="`${f.source}:${f.id}`" v-preview="catalogPreview(f)" class="flex w-full items-center justify-between gap-3 rounded px-2 py-1.5 text-left hover:bg-muted" @click="choose(f)">
              <span class="truncate text-[17px] leading-snug" :style="{ fontFamily: previewStack(catalogPreview(f)) }">{{ f.family }}</span>
              <span class="shrink-0 text-xs text-muted-foreground">{{ categoryLabel(f.category) }}</span>
            </button>
            <p v-if="!pending && !results.length" class="px-2 py-3 text-sm text-muted-foreground">No fonts match. Try another name.</p>
          </div>
        </PopoverContent>
      </Popover>
      <NativeSelect :model-value="String(model.weight)" class="w-24" aria-label="Weight" @update:model-value="model = { ...model, weight: Number($event) }">
        <option v-for="w in weights" :key="w" :value="String(w)">{{ w }}</option>
      </NativeSelect>
    </div>
  </div>
</template>
