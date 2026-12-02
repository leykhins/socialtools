<script setup lang="ts">
import { toast } from 'vue-sonner'
import { Plus, Trash2, Upload } from '@lucide/vue'
import type { BrandColor, BrandGradient, BrandKit, Slide } from '~~/shared/slides'
import { contrastRatio, gradientCss, themeFromBrand, TEMPLATES } from '~~/shared/slides'

const db = useDb()
await useWorkspace()
const client = useCurrentClient()
const { data: brand, refresh } = await useBrand(() => client.value?.id)

const kit = ref<BrandKit | null>(null)
const saved = ref('')
// Reload the editable copy only when the client changes, so refreshing fonts or assets keeps unsaved edits.
watch(() => brand.value?.kit?.client_id, () => {
  const k = brand.value?.kit
  if (!k) return
  kit.value = structuredClone(toRaw(k))
  saved.value = JSON.stringify(kit.value)
}, { immediate: true })
const dirty = computed(() => !!kit.value && JSON.stringify(kit.value) !== saved.value)

const ROLES: BrandColor['role'][] = ['primary', 'secondary', 'accent', 'neutral', 'text']
const roleLabel = (r: string) => r.charAt(0).toUpperCase() + r.slice(1)
const id = () => crypto.randomUUID().slice(0, 8)

function addColor() {
  if (!kit.value) return
  const used = new Set(kit.value.colors.map(c => c.role))
  const role = ROLES.find(r => !used.has(r)) ?? 'neutral'
  kit.value.colors.push({ id: id(), name: roleLabel(role), hex: role === 'text' ? '#111111' : '#508858', role })
}

function addGradient() {
  if (!kit.value) return
  const [a, b] = kit.value.colors
  kit.value.gradients.push({
    id: id(),
    name: `Gradient ${kit.value.gradients.length + 1}`,
    kind: 'linear',
    angle: 135,
    stops: [{ color: a ? `brand:${a.id}` : '#508858', at: 0 }, { color: b ? `brand:${b.id}` : '#1d2420', at: 100 }],
  })
}

/** Builds a few gradients from the brand colours so there's something to start from. */
function suggestGradients() {
  if (!kit.value || kit.value.colors.length < 2) return toast.info('Add at least two brand colours first.')
  const c = kit.value.colors
  const ref = (i: number) => `brand:${c[i % c.length]!.id}`
  const pairs: [number, number, number, BrandGradient['kind']][] = [[0, 1, 135, 'linear'], [0, 2, 180, 'linear'], [1, 0, 0, 'radial']]
  for (const [x, y, angle, kind] of pairs) {
    kit.value.gradients.push({ id: id(), name: `${c[x % c.length]!.name} to ${c[y % c.length]!.name}`, kind, angle, stops: [{ color: ref(x), at: 0 }, { color: ref(y), at: 100 }] })
  }
}

async function save() {
  if (!kit.value || !client.value) return
  const { client_id: _, ...rest } = kit.value
  const { error } = await db.from('brand_kits').update(rest as never).eq('client_id', client.value.id)
  if (error) return toast.error(`Couldn't save: ${error.message}`)
  saved.value = JSON.stringify(kit.value)
  await refresh()
  toast.success('Brand kit saved')
}

// Logos
const uploading = ref<string | null>(null)
async function uploadLogo(slot: 'logo_dark_id' | 'logo_light_id', e: Event) {
  const file = (e.target as HTMLInputElement).files?.[0]
  if (!file || !client.value || !kit.value) return
  uploading.value = slot
  try {
    const asset = await uploadAsset(client.value.id, file, 'logo')
    kit.value[slot] = asset.id
    await refresh()
  }
  catch (err) { toast.error(`Upload failed: ${(err as Error).message}`) }
  finally { uploading.value = null }
}
const assetUrl = (aid: string | null) => publicUrl(brand.value?.assets.find(a => a.id === aid)?.path)

// Custom font upload
const fontFamily = ref('')
const fontWeight = ref('400')
const fontFile = ref<File | null>(null)
async function addUploadedFont() {
  if (!client.value || !fontFile.value || !fontFamily.value.trim()) return
  try {
    await uploadFont(client.value.id, fontFile.value, fontFamily.value.trim(), Number(fontWeight.value))
    toast.success(`Added ${fontFamily.value} ${fontWeight.value}`)
    fontFamily.value = ''
    fontFile.value = null
    await refresh()
  }
  catch (err) { toast.error(`Upload failed: ${(err as Error).message}`) }
}

// Live preview
const previewSlides = computed<Pick<Slide, 'template' | 'content' | 'style'>[]>(() => [
  { template: 'cover', content: { kicker: client.value?.name, title: 'Your headline sits here', subtitle: 'Body text uses the body font.' }, style: {} },
  { template: 'stat', content: { stat: '24%', label: 'Accent colour', body: 'Numbers, buttons and highlights.' }, style: {} },
])
const previewTheme = computed(() => themeFromBrand(kit.value))

const textOn = (hex: string) => contrastRatio(hex, '#ffffff') >= contrastRatio(hex, '#111111') ? '#ffffff' : '#111111'
</script>

<template>
  <div v-if="client && kit">
    <PageHeader title="Brand kit" :description="`Colours, fonts and logos for ${client.name}. New posts start from these, and slides using brand colours update when you change them here.`">
      <span v-if="dirty" class="text-sm text-muted-foreground">Unsaved changes</span>
      <Button :disabled="!dirty" @click="save">Save brand kit</Button>
    </PageHeader>

    <div class="grid gap-8 xl:grid-cols-[minmax(0,1fr)_360px]">
      <div class="space-y-6">
        <!-- Colours -->
        <section class="sheet p-6">
          <div class="flex items-start justify-between gap-4">
            <div>
              <h2>Colours</h2>
              <p class="mt-1 text-sm text-muted-foreground">Primary fills slide backgrounds, accent marks numbers and buttons, text sets body copy.</p>
            </div>
            <Button variant="outline" size="sm" @click="addColor"><Plus class="size-4" /> Add colour</Button>
          </div>
          <div class="mt-5 grid gap-3 sm:grid-cols-2">
            <div v-for="(c, i) in kit.colors" :key="c.id" class="flex gap-3 rounded-md border border-border/70 bg-white p-3">
              <Popover>
                <PopoverTrigger as-child>
                  <button type="button" class="grid size-16 shrink-0 place-items-end rounded-[5px] p-1.5 text-[10px] font-medium ring-1 ring-black/10 transition hover:ring-graphite/50" :style="{ background: c.hex, color: textOn(c.hex) }" :aria-label="`Change ${c.name} colour`">
                    <span class="num">{{ contrastRatio(c.hex, textOn(c.hex)).toFixed(1) }}:1</span>
                  </button>
                </PopoverTrigger>
                <PopoverContent align="start" class="w-auto p-3">
                  <ColorPicker v-model="c.hex" />
                </PopoverContent>
              </Popover>
              <div class="min-w-0 flex-1 space-y-2">
                <div class="flex gap-2">
                  <Input v-model="c.name" class="h-8" aria-label="Colour name" />
                  <Button variant="ghost" size="icon" class="size-8 shrink-0" :aria-label="`Remove ${c.name}`" @click="kit.colors.splice(i, 1)"><Trash2 class="size-4" /></Button>
                </div>
                <div class="flex gap-2">
                  <Input v-model="c.hex" class="num h-8 w-28 font-normal" aria-label="Hex value" maxlength="7" />
                  <NativeSelect v-model="c.role" class="h-8 flex-1" aria-label="Role">
                    <option v-for="r in ROLES" :key="r" :value="r">{{ roleLabel(r) }}</option>
                  </NativeSelect>
                </div>
              </div>
            </div>
          </div>
          <p v-if="!kit.colors.length" class="mt-4 text-sm text-muted-foreground">No colours yet. Add the client's primary colour first.</p>
        </section>

        <!-- Gradients -->
        <section class="sheet p-6">
          <div class="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h2>Gradients</h2>
              <p class="mt-1 text-sm text-muted-foreground">Built from brand colours, available as slide backgrounds.</p>
            </div>
            <div class="flex gap-2">
              <Button variant="ghost" size="sm" @click="suggestGradients">Suggest from colours</Button>
              <Button variant="outline" size="sm" @click="addGradient"><Plus class="size-4" /> Add gradient</Button>
            </div>
          </div>
          <div class="mt-5 space-y-5">
            <details v-for="(g, i) in kit.gradients" :key="g.id" class="group rounded-md border border-border/70 bg-white">
              <summary class="flex items-center gap-3 p-3">
                <span class="h-9 w-16 shrink-0 rounded-[4px]" :style="{ background: gradientCss(g, kit) }" />
                <Input v-model="g.name" class="h-8 max-w-56" aria-label="Gradient name" @click.stop />
                <span class="ml-auto text-xs text-muted-foreground group-open:hidden">Edit</span>
                <Button variant="ghost" size="icon" class="size-8" :aria-label="`Remove ${g.name}`" @click.prevent="kit.gradients.splice(i, 1)"><Trash2 class="size-4" /></Button>
              </summary>
              <div class="border-t border-border/70 p-4">
                <GradientEditor v-model="kit.gradients[i]!" :colors="kit.colors" />
              </div>
            </details>
          </div>
        </section>

        <!-- Fonts -->
        <section class="sheet p-6">
          <h2>Fonts</h2>
          <p class="mt-1 text-sm text-muted-foreground">Search Google Fonts, other open-source fonts and Fontshare, or upload the client's own files. Check each font's licence before using it in paid work.</p>
          <div class="mt-5 grid gap-5 sm:grid-cols-2">
            <FontPicker v-model="kit.heading_font" :client-id="client.id" :fonts="brand?.fonts ?? []" label="Headings" @added="refresh" />
            <FontPicker v-model="kit.body_font" :client-id="client.id" :fonts="brand?.fonts ?? []" label="Body text" @added="refresh" />
          </div>
          <details class="mt-6 rounded-md border border-border/70 bg-white">
            <summary class="p-3 text-sm font-medium">Upload a font file</summary>
            <form class="grid gap-3 border-t border-border/70 p-4 sm:grid-cols-[1fr_7rem_1fr_auto] sm:items-end" @submit.prevent="addUploadedFont">
              <div class="space-y-1.5">
                <Label for="ffam" class="text-xs font-normal text-muted-foreground">Family name</Label>
                <Input id="ffam" v-model="fontFamily" placeholder="Brand Sans" class="h-9" required />
              </div>
              <div class="space-y-1.5">
                <Label for="fw" class="text-xs font-normal text-muted-foreground">Weight</Label>
                <NativeSelect id="fw" v-model="fontWeight" class="h-9">
                  <option v-for="w in [300, 400, 500, 600, 700, 800, 900]" :key="w" :value="String(w)">{{ w }}</option>
                </NativeSelect>
              </div>
              <div class="space-y-1.5">
                <Label for="ffile" class="text-xs font-normal text-muted-foreground">File (.woff2, .otf, .ttf)</Label>
                <Input id="ffile" type="file" accept=".woff2,.woff,.otf,.ttf" class="h-9" required @change="fontFile = ($event.target as HTMLInputElement).files?.[0] ?? null" />
              </div>
              <Button type="submit" size="sm" class="h-9">Upload font</Button>
            </form>
          </details>
        </section>

        <!-- Voice -->
        <section class="sheet p-6">
          <h2>Voice and audience</h2>
          <p class="mt-1 text-sm text-muted-foreground">AI writing follows these. A few plain sentences work better than a list of adjectives.</p>
          <div class="mt-5 grid gap-4 sm:grid-cols-2">
            <div class="space-y-1.5">
              <Label for="voice">How the brand sounds</Label>
              <Textarea id="voice" :model-value="kit.voice ?? ''" rows="4" placeholder="Warm and direct, like a barista who knows your order. Short sentences. Talks about the beans and the people, not prices." @update:model-value="kit.voice = String($event) || null" />
            </div>
            <div class="space-y-1.5">
              <Label for="aud">Who the posts are for</Label>
              <Textarea id="aud" :model-value="kit.audience ?? ''" rows="4" placeholder="Commuters and remote workers in North Vancouver who care where their coffee comes from." @update:model-value="kit.audience = String($event) || null" />
            </div>
          </div>
        </section>

        <!-- Logos and footer -->
        <section class="sheet p-6">
          <h2>Logos and footer</h2>
          <p class="mt-1 text-sm text-muted-foreground">Slides pick the logo that reads best on their background.</p>
          <div class="mt-5 grid gap-4 sm:grid-cols-2">
            <div v-for="slot in ([{ key: 'logo_dark_id', label: 'For light backgrounds', bg: '#ffffff' }, { key: 'logo_light_id', label: 'For dark backgrounds', bg: '#1d2420' }] as const)" :key="slot.key">
              <p class="mb-1.5 text-sm font-medium">{{ slot.label }}</p>
              <label class="relative grid h-28 cursor-pointer place-items-center rounded-md border border-dashed border-graphite/30 p-4 hover:border-fern" :style="{ background: slot.bg }">
                <img v-if="assetUrl(kit[slot.key])" :src="assetUrl(kit[slot.key])!" alt="" class="max-h-full max-w-full object-contain">
                <span v-else class="flex items-center gap-2 text-sm" :class="slot.bg === '#ffffff' ? 'text-graphite' : 'text-white/70'"><Upload class="size-4" /> {{ uploading === slot.key ? 'Uploading…' : 'Upload logo' }}</span>
                <input type="file" accept="image/png,image/svg+xml,image/webp,image/jpeg" class="sr-only" @change="uploadLogo(slot.key, $event)">
              </label>
              <button v-if="kit[slot.key]" class="mt-1.5 text-xs text-muted-foreground hover:underline" @click="kit[slot.key] = null">Remove</button>
            </div>
          </div>
          <div class="mt-6 grid gap-4 sm:grid-cols-3">
            <div class="space-y-1.5">
              <Label for="handle">Social handle</Label>
              <Input id="handle" :model-value="kit.handle ?? ''" @update:model-value="kit.handle = String($event) || null" placeholder="@northshoredental" />
            </div>
            <div class="space-y-1.5">
              <Label for="web">Website</Label>
              <Input id="web" :model-value="kit.website ?? ''" @update:model-value="kit.website = String($event) || null" placeholder="northshoredental.ca" />
            </div>
            <div class="space-y-1.5">
              <Label for="cta">Default call to action</Label>
              <Input id="cta" :model-value="kit.cta_text ?? ''" @update:model-value="kit.cta_text = String($event) || null" placeholder="Book a visit" />
            </div>
          </div>
        </section>
      </div>

      <!-- Live preview -->
      <aside class="xl:sticky xl:top-8 xl:self-start">
        <p class="mb-4 text-sm font-medium">Preview</p>
        <div class="flex flex-col items-start gap-12 pl-5 pt-3">
          <div v-for="(s, i) in previewSlides" :key="i" class="relative">
            <CropMarks :selected="i === 0" />
            <ScaledSlide size="portrait" :width="280">
              <SlideCanvas :slide="s" :theme="i === 1 ? { ...previewTheme, background: { kind: 'solid', color: '#ffffff' }, textColor: kit.colors.find(c => c.role === 'text') ? `brand:${kit.colors.find(c => c.role === 'text')!.id}` : '#111111' } : previewTheme"
                           size="portrait" :kit="kit" :assets="brand?.assets ?? []" :fonts="brand?.fonts ?? []" :index="i" :total="2" />
            </ScaledSlide>
          </div>
        </div>
        <p class="mt-4 text-xs text-muted-foreground">{{ TEMPLATES.cover.label }} and {{ TEMPLATES.stat.label.toLowerCase() }} slides, as new posts will start.</p>
      </aside>
    </div>
  </div>
</template>
