<script setup lang="ts">
import type { Background, BrandKit, Gradient } from '~~/shared/slides'
import { gradientCss } from '~~/shared/slides'
import type { AssetRow } from '~/composables/useStudio'

/** Solid brand colour, a gradient (brand presets or custom), or a library image with a colour overlay. */
const props = defineProps<{ kit: BrandKit | null, assets: AssetRow[] }>()
const model = defineModel<Background>({ required: true })

const colors = computed(() => props.kit?.colors ?? [])
const firstColor = computed(() => colors.value[0] ? `brand:${colors.value[0].id}` : '#1d2420')

function setKind(kind: Background['kind']) {
  if (kind === model.value.kind) return
  if (kind === 'solid') model.value = { kind, color: firstColor.value }
  if (kind === 'gradient') {
    const preset = props.kit?.gradients[0]
    model.value = preset
      ? { kind, gradient: { kind: preset.kind, angle: preset.angle, stops: preset.stops }, gradientId: preset.id }
      : { kind, gradient: { kind: 'linear', angle: 135, stops: [{ color: firstColor.value, at: 0 }, { color: colors.value[1] ? `brand:${colors.value[1].id}` : '#508858', at: 100 }] } }
  }
  if (kind === 'image') model.value = { kind, assetId: props.assets.find(a => a.kind === 'image')?.id ?? null, overlay: firstColor.value, overlayOpacity: 0.45 }
}

const gradient = computed({
  get: (): Gradient => model.value.kind === 'gradient' ? model.value.gradient : { kind: 'linear', angle: 135, stops: [] },
  set: (g: Gradient) => { model.value = { kind: 'gradient', gradient: g } },
})
const images = computed(() => props.assets.filter(a => a.kind === 'image'))
</script>

<template>
  <div class="space-y-4">
    <div class="grid grid-cols-3 rounded-md border border-input p-0.5 text-sm">
      <button v-for="k in (['solid', 'gradient', 'image'] as const)" :key="k" type="button" class="rounded px-2 py-1"
              :class="model.kind === k ? 'bg-fern-wash font-medium text-slate' : 'text-graphite hover:text-slate'" :aria-pressed="model.kind === k" @click="setKind(k)">
        {{ { solid: 'Colour', gradient: 'Gradient', image: 'Image' }[k] }}
      </button>
    </div>

    <ColorField v-if="model.kind === 'solid'" v-model="model.color" :colors="colors" />

    <template v-else-if="model.kind === 'gradient'">
      <div v-if="kit?.gradients.length" class="space-y-1.5">
        <Label class="text-xs font-normal text-muted-foreground">Brand gradients</Label>
        <div class="flex flex-wrap gap-2">
          <button v-for="g in kit.gradients" :key="g.id" type="button" class="h-9 w-14 rounded-[4px] ring-offset-2 ring-offset-sheet"
                  :class="model.gradientId === g.id ? 'ring-2 ring-fern' : 'ring-1 ring-black/10'"
                  :style="{ background: gradientCss(g, kit) }" :title="g.name" :aria-label="g.name"
                  @click="model = { kind: 'gradient', gradient: { kind: g.kind, angle: g.angle, stops: g.stops }, gradientId: g.id }" />
        </div>
      </div>
      <details class="rounded-md border border-border/70 bg-white" :open="!kit?.gradients.length">
        <summary class="px-3 py-2 text-sm">Custom gradient</summary>
        <div class="border-t border-border/70 p-3"><GradientEditor v-model="gradient" :colors="colors" /></div>
      </details>
    </template>

    <template v-else>
      <div v-if="images.length" class="grid max-h-48 grid-cols-4 gap-1.5 overflow-y-auto">
        <button v-for="a in images" :key="a.id" type="button" class="aspect-square overflow-hidden rounded-[3px] ring-offset-1"
                :class="model.assetId === a.id ? 'ring-2 ring-fern' : 'ring-1 ring-black/10'" :aria-label="a.name" @click="model = { ...model, assetId: a.id }">
          <img :src="publicUrl(a.path)!" alt="" class="size-full object-cover" loading="lazy">
        </button>
      </div>
      <p v-else class="text-sm text-muted-foreground">Upload photos in the library to use them here.</p>
      <ColorField v-model="model.overlay" :colors="colors" label="Overlay colour" />
      <div class="space-y-1">
        <Label class="text-xs font-normal text-muted-foreground">Overlay strength <span class="num">{{ Math.round(model.overlayOpacity * 100) }}%</span></Label>
        <input type="range" min="0" max="0.9" step="0.05" :value="model.overlayOpacity" class="w-full accent-[var(--fern)]"
               @input="model = { ...model, overlayOpacity: Number(($event.target as HTMLInputElement).value) }">
      </div>
    </template>
  </div>
</template>
