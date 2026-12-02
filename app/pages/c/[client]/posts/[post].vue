<script setup lang="ts">
import { toast } from 'vue-sonner'
import { VueDraggable } from 'vue-draggable-plus'
import { ArrowLeft, ChevronDown, Copy, Download, Plus, Sparkles, Trash2 } from '@lucide/vue'
import type { GeneratedPostResult } from '~/composables/useContent'
import type { SizeKey, Slide, TemplateKey, Theme } from '~~/shared/slides'
import { SIZES, TEMPLATES, newSlide, slidesFromGenerated, themeFromBrand } from '~~/shared/slides'

definePageMeta({ layout: 'builder' })

const db = useDb()
const route = useRoute()
await useWorkspace()
const client = useCurrentClient()
const { data: brand, refresh: refreshBrand } = await useBrand(() => client.value?.id)
const postId = route.params.post as string

// ---- Load ---------------------------------------------------------------

const { data: loaded, error: loadError } = await useAsyncData(`post:${postId}`, async () => {
  const { data, error } = await db.from('posts').select('*, slides(*)').eq('id', postId).single()
  if (error) throw error
  return data
})

const title = ref(loaded.value?.title ?? '')
const size = ref<SizeKey>((loaded.value?.size as SizeKey) ?? 'portrait')
const caption = ref(loaded.value?.caption ?? '')
const status = ref(loaded.value?.status ?? 'draft')
const theme = ref<Theme>({ ...themeFromBrand(brand.value?.kit ?? null), ...(loaded.value?.theme as Partial<Theme>) })
const slides = ref<Slide[]>(([...(loaded.value?.slides ?? [])].sort((a, b) => a.position - b.position)) as unknown as Slide[])
const selectedId = ref(slides.value[0]?.id ?? '')
const selectedIndex = computed(() => Math.max(0, slides.value.findIndex(s => s.id === selectedId.value)))
const selected = computed({
  get: () => slides.value[selectedIndex.value]!,
  set: (s: Slide) => { slides.value[selectedIndex.value] = s },
})

// ---- Autosave -----------------------------------------------------------

const removed = new Set<string>()
const saveState = ref<'saved' | 'saving' | 'unsaved' | 'error'>('saved')

async function save() {
  saveState.value = 'saving'
  slides.value.forEach((s, i) => { s.position = i })
  const [p, up] = await Promise.all([
    db.from('posts').update({
      title: title.value.trim() || 'Untitled post',
      size: size.value,
      caption: caption.value,
      status: status.value,
      format: slides.value.length > 1 ? 'carousel' : 'single',
      theme: theme.value as never,
    }).eq('id', postId),
    db.from('slides').upsert(slides.value.map(s => ({ id: s.id, post_id: postId, position: s.position, template: s.template, content: s.content as never, style: s.style as never }))),
  ])
  if (removed.size) await db.from('slides').delete().in('id', [...removed])
  removed.clear()
  saveState.value = p.error || up.error ? 'error' : 'saved'
  if (p.error || up.error) toast.error(`Couldn't save: ${(p.error ?? up.error)!.message}`)
}
const saveSoon = useDebounceFn(save, 700)
watch([title, size, caption, status, theme, slides], () => { saveState.value = 'unsaved'; saveSoon() }, { deep: true })
onBeforeRouteLeave(async () => { if (saveState.value === 'unsaved') await save() })

// ---- Slides -------------------------------------------------------------

function addSlide(template: TemplateKey) {
  const s = { id: crypto.randomUUID(), ...newSlide(template, selectedIndex.value + 1) } as Slide
  slides.value.splice(selectedIndex.value + 1, 0, s)
  selectedId.value = s.id
  addOpen.value = false
}
function duplicate(s: Slide) {
  const i = slides.value.findIndex(x => x.id === s.id)
  const copy = { ...structuredClone(toRaw(s)), id: crypto.randomUUID() }
  slides.value.splice(i + 1, 0, copy)
  selectedId.value = copy.id
}
function remove(s: Slide) {
  if (slides.value.length === 1) return toast.info('A post needs at least one slide.')
  const i = slides.value.findIndex(x => x.id === s.id)
  slides.value.splice(i, 1)
  removed.add(s.id)
  selectedId.value = slides.value[Math.min(i, slides.value.length - 1)]!.id
}
const addOpen = ref(false)

function onKey(e: KeyboardEvent) {
  const t = e.target as HTMLElement
  if (t.closest('input, textarea, select, [contenteditable], [role="dialog"]')) return
  if (e.key === 'ArrowDown' || e.key === 'ArrowRight') selectedId.value = slides.value[Math.min(selectedIndex.value + 1, slides.value.length - 1)]!.id
  if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') selectedId.value = slides.value[Math.max(selectedIndex.value - 1, 0)]!.id
}
useEventListener('keydown', onKey)

// ---- Stage sizing ------------------------------------------------------

const stage = useTemplateRef<HTMLElement>('stage')
const { width: stageW, height: stageH } = useElementSize(stage)
const canvasWidth = computed(() => {
  const { w, h } = SIZES[size.value]
  const availW = Math.max(160, stageW.value - 96)
  const availH = Math.max(160, stageH.value - 96)
  return Math.floor(Math.min(availW, availH * (w / h)))
})

// ---- Export ------------------------------------------------------------

const { png, zip, pdf } = useExport()
const exporting = ref<null | 'png' | 'zip' | 'pdf'>(null)
const exportEls = ref<HTMLElement[]>([])

async function runExport(kind: 'png' | 'zip' | 'pdf') {
  if (saveState.value === 'unsaved') await save()
  exporting.value = kind
  await nextTick()
  await new Promise(r => requestAnimationFrame(r))
  try {
    const els = exportEls.value.filter(Boolean)
    if (kind === 'png') await png(els[selectedIndex.value]!, size.value, title.value, selectedIndex.value)
    if (kind === 'zip') await zip(els, size.value, title.value)
    if (kind === 'pdf') await pdf(els, size.value, title.value)
    status.value = 'exported'
    toast.success(kind === 'pdf' ? 'PDF downloaded' : kind === 'zip' ? `${els.length} slides downloaded` : 'Slide downloaded')
  }
  catch (e) {
    console.error(e)
    toast.error(`Export failed: ${(e as Error).message}`)
  }
  finally {
    exporting.value = null
    exportEls.value = []
  }
}

async function copyCaption() {
  await navigator.clipboard.writeText(caption.value)
  toast.success('Caption copied')
}

// ---- Generate with AI ------------------------------------------------------

const genOpen = ref(false)
function applyGenerated(result: GeneratedPostResult) {
  const before = { slides: structuredClone(toRaw(slides.value)), caption: caption.value, title: title.value }
  slides.value.forEach(s => removed.add(s.id))
  slides.value = slidesFromGenerated(result.slides as never).map(s => ({ ...s, id: crypto.randomUUID() }) as Slide)
  selectedId.value = slides.value[0]!.id
  caption.value = result.caption
  if (/^(New carousel|New post|Untitled post)$/.test(title.value.trim())) title.value = result.title
  toast.success(`Wrote ${slides.value.length} ${slides.value.length === 1 ? 'slide' : 'slides'} and a caption`, {
    action: {
      label: 'Undo',
      onClick: () => {
        slides.value.forEach(s => removed.add(s.id))
        before.slides.forEach(s => removed.delete(s.id))
        slides.value = before.slides
        caption.value = before.caption
        title.value = before.title
        selectedId.value = slides.value[0]!.id
      },
    },
  })
}

const tab = ref<'slide' | 'design' | 'caption'>('slide')
const saveLabel = computed(() => ({ saved: 'Saved', saving: 'Saving…', unsaved: 'Unsaved changes', error: 'Not saved' }[saveState.value]))
const kit = computed(() => brand.value?.kit ?? null)
const assets = computed(() => brand.value?.assets ?? [])
const fonts = computed(() => brand.value?.fonts ?? [])
</script>

<template>
  <div v-if="loadError" class="p-10">
    <h1>This post couldn't be opened</h1>
    <p class="mt-2 text-muted-foreground">It may have been deleted. Go back to the studio to pick another.</p>
    <Button class="mt-6" as-child><NuxtLink :to="`/c/${route.params.client}/studio`">Back to studio</NuxtLink></Button>
  </div>

  <template v-else-if="client && selected">
    <!-- Top bar -->
    <header class="flex h-14 shrink-0 items-center gap-3 border-b border-sidebar-border bg-table px-4 md:px-6">
      <NuxtLink :to="`/c/${client.slug}/studio`" class="flex items-center gap-1.5 text-sm text-graphite hover:text-slate">
        <ArrowLeft class="size-4" /> <span class="hidden sm:inline">{{ client.name }}</span>
      </NuxtLink>
      <span class="text-graphite/40" aria-hidden="true">/</span>
      <input v-model="title" class="min-w-0 max-w-sm flex-1 rounded-md bg-transparent px-2 py-1 text-[15px] font-semibold text-slate outline-none hover:bg-sheet focus:bg-sheet" aria-label="Post title">
      <Button variant="outline" size="sm" class="ml-auto" @click="genOpen = true"><Sparkles class="size-4" /> <span class="hidden md:inline">Generate with AI</span></Button>
      <span class="text-xs" :class="saveState === 'error' ? 'text-destructive' : 'text-muted-foreground'" aria-live="polite">{{ saveLabel }}</span>
      <DropdownMenu>
        <DropdownMenuTrigger as-child>
          <Button :disabled="!!exporting"><Download class="size-4" /> {{ exporting ? 'Exporting…' : 'Export' }} <ChevronDown class="size-4" /></Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" class="w-64">
          <DropdownMenuItem v-if="slides.length > 1" @click="runExport('zip')">
            <span><span class="block">All slides as PNG</span><span class="block text-xs text-muted-foreground">ZIP for Instagram and Facebook</span></span>
          </DropdownMenuItem>
          <DropdownMenuItem v-if="slides.length > 1" @click="runExport('pdf')">
            <span><span class="block">PDF</span><span class="block text-xs text-muted-foreground">LinkedIn document carousel</span></span>
          </DropdownMenuItem>
          <DropdownMenuItem @click="runExport('png')">
            <span><span class="block">{{ slides.length > 1 ? 'This slide as PNG' : 'PNG' }}</span><span class="block text-xs text-muted-foreground">{{ SIZES[size].w }} × {{ SIZES[size].h }} px</span></span>
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem :disabled="!caption" @click="copyCaption">Copy caption</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </header>

    <div class="flex min-h-0 flex-1">
      <!-- Slide list -->
      <aside class="flex w-40 shrink-0 flex-col border-r border-sidebar-border" aria-label="Slides">
        <VueDraggable v-model="slides" :animation="150" class="flex-1 space-y-4 overflow-y-auto px-5 py-5" handle=".drag">
          <div v-for="(s, i) in slides" :key="s.id" class="group">
            <div class="mb-1 flex items-center justify-between text-xs text-muted-foreground">
              <span class="num">{{ i + 1 }}</span>
              <span class="flex gap-0.5 opacity-0 transition group-hover:opacity-100 group-focus-within:opacity-100">
                <button class="rounded p-0.5 hover:bg-sidebar-accent hover:text-slate" :aria-label="`Duplicate slide ${i + 1}`" @click="duplicate(s)"><Copy class="size-3.5" /></button>
                <button class="rounded p-0.5 hover:bg-sidebar-accent hover:text-destructive" :aria-label="`Delete slide ${i + 1}`" @click="remove(s)"><Trash2 class="size-3.5" /></button>
              </span>
            </div>
            <button
              class="drag block overflow-hidden rounded-[3px] transition"
              :class="s.id === selectedId ? 'ring-2 ring-fern ring-offset-2 ring-offset-table' : 'ring-1 ring-black/10 hover:ring-graphite/40'"
              :aria-label="`Slide ${i + 1}, ${TEMPLATES[s.template].label}`" :aria-current="s.id === selectedId"
              @click="selectedId = s.id"
            >
              <ScaledSlide :size="size" :width="104">
                <SlideCanvas :slide="s" :theme="theme" :size="size" :kit="kit" :assets="assets" :fonts="fonts" :index="i" :total="slides.length" />
              </ScaledSlide>
            </button>
          </div>
        </VueDraggable>
        <Popover v-model:open="addOpen">
          <PopoverTrigger as-child>
            <button class="m-3 flex items-center justify-center gap-1.5 rounded-md border border-dashed border-graphite/40 py-2 text-sm text-graphite hover:border-fern hover:text-slate">
              <Plus class="size-4" /> Add slide
            </button>
          </PopoverTrigger>
          <PopoverContent side="right" align="end" class="w-72 p-1.5">
            <p class="px-2 pb-1.5 pt-1 text-xs text-muted-foreground">Adds after slide {{ selectedIndex + 1 }}</p>
            <button v-for="(t, key) in TEMPLATES" :key="key" class="block w-full rounded px-2 py-1.5 text-left hover:bg-muted" @click="addSlide(key)">
              <span class="block text-sm font-medium">{{ t.label }}</span>
              <span class="block text-xs text-muted-foreground">{{ t.description }}</span>
            </button>
          </PopoverContent>
        </Popover>
      </aside>

      <!-- Stage -->
      <section ref="stage" class="relative grid min-w-0 flex-1 place-items-center overflow-hidden" aria-label="Selected slide">
        <div class="relative">
          <CropMarks selected :gap="8" :len="18" />
          <ScaledSlide :size="size" :width="canvasWidth">
            <SlideCanvas :slide="selected" :theme="theme" :size="size" :kit="kit" :assets="assets" :fonts="fonts" :index="selectedIndex" :total="slides.length" />
          </ScaledSlide>
        </div>
        <p class="num absolute bottom-3 left-1/2 -translate-x-1/2 text-xs text-muted-foreground">
          {{ SIZES[size].w }} × {{ SIZES[size].h }}
        </p>
      </section>

      <!-- Inspector -->
      <aside class="w-[340px] shrink-0 overflow-y-auto border-l border-sidebar-border bg-sheet">
        <Tabs v-model="tab" class="gap-0">
          <TabsList class="sticky top-0 z-10 m-3 grid w-[calc(100%-1.5rem)] grid-cols-3">
            <TabsTrigger value="slide">Slide {{ selectedIndex + 1 }}</TabsTrigger>
            <TabsTrigger value="design">Design</TabsTrigger>
            <TabsTrigger value="caption">Caption</TabsTrigger>
          </TabsList>
          <TabsContent value="slide" class="px-5 pb-8 pt-2">
            <SlideInspector v-model="selected" :kit="kit" :assets="assets" :theme="theme" />
          </TabsContent>
          <TabsContent value="design" class="px-5 pb-8 pt-2">
            <DesignInspector v-model:theme="theme" v-model:size="size" :kit="kit" :assets="assets" :fonts="fonts" :client-id="client.id" @fonts-changed="refreshBrand" />
          </TabsContent>
          <TabsContent value="caption" class="space-y-3 px-5 pb-8 pt-2">
            <Label for="caption" class="text-xs font-normal text-muted-foreground">Post caption and hashtags</Label>
            <Textarea id="caption" v-model="caption" rows="14" class="resize-y text-[15px]" placeholder="Write the caption that goes with this post." />
            <div class="flex justify-between text-xs text-muted-foreground">
              <span class="num" :class="caption.length > 2200 ? 'text-destructive' : ''">{{ caption.length }} / 2,200 Instagram</span>
              <span class="num" :class="caption.length > 3000 ? 'text-destructive' : ''">3,000 LinkedIn</span>
            </div>
            <Button variant="outline" size="sm" :disabled="!caption" @click="copyCaption"><Copy class="size-4" /> Copy caption</Button>
          </TabsContent>
        </Tabs>
      </aside>
    </div>

    <GenerateDialog v-model:open="genOpen" :client-id="client.id" :client-slug="client.slug" :source-id="loaded?.source_id ?? null"
                    :format="slides.length > 1 ? 'carousel' : 'single'" submit-label="Replace slides"
                    :warning="`Replaces the ${slides.length} current ${slides.length === 1 ? 'slide' : 'slides'} and the caption. You can undo straight after.`" @generated="applyGenerated" />

    <!-- Full-size copies for export, rendered off-screen only while exporting -->
    <div v-if="exporting" class="pointer-events-none fixed left-[-30000px] top-0" aria-hidden="true">
      <div v-for="(s, i) in slides" :key="s.id" :ref="(el) => { if (el) exportEls[i] = (el as HTMLElement).firstElementChild as HTMLElement }">
        <SlideCanvas :slide="s" :theme="theme" :size="size" :kit="kit" :assets="assets" :fonts="fonts" :index="i" :total="slides.length" />
      </div>
    </div>
  </template>
</template>
