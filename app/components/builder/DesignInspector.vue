<script setup lang="ts">
import type { BrandKit, SizeKey, Theme } from '~~/shared/slides'
import { SIZES, themeFromBrand } from '~~/shared/slides'
import type { AssetRow, FontRow } from '~/composables/useStudio'

/** Post-wide look: size, background, colours, fonts and the repeating brand elements. */
const props = defineProps<{ kit: BrandKit | null, assets: AssetRow[], fonts: FontRow[], clientId: string }>()
const theme = defineModel<Theme>('theme', { required: true })
const size = defineModel<SizeKey>('size', { required: true })
const emit = defineEmits<{ fontsChanged: [] }>()

const toggles = [
  { key: 'showLogo', label: 'Logo' },
  { key: 'showHandle', label: 'Handle or website' },
  { key: 'showPageNumbers', label: 'Page numbers' },
  { key: 'showSwipeCue', label: 'Swipe cue on the first slide' },
] as const

function resetToBrand() {
  theme.value = themeFromBrand(props.kit)
}
</script>

<template>
  <div class="space-y-6">
    <div class="space-y-1.5">
      <Label class="text-xs font-normal text-muted-foreground">Size</Label>
      <div class="grid grid-cols-4 gap-1.5">
        <button v-for="(s, key) in SIZES" :key="key" type="button" class="flex flex-col items-center gap-1.5 rounded-md border px-1 py-2 text-xs"
                :class="size === key ? 'border-fern bg-fern-wash font-medium text-slate' : 'border-border bg-white text-graphite hover:border-graphite/40'"
                :title="s.hint" :aria-pressed="size === key" @click="size = key">
          <span class="block rounded-[2px] border-[1.5px]" :class="size === key ? 'border-fern' : 'border-graphite/50'" :style="{ width: `${s.w / 60}px`, height: `${s.h / 60}px` }" />
          {{ s.label }}
        </button>
      </div>
      <p class="text-xs text-muted-foreground">{{ SIZES[size].hint }}</p>
    </div>

    <div class="space-y-2">
      <Label class="text-xs font-normal text-muted-foreground">Background</Label>
      <BackgroundPicker v-model="theme.background" :kit="kit" :assets="assets" />
    </div>

    <div class="grid gap-4">
      <ColorField v-model="theme.textColor" :colors="kit?.colors ?? []" label="Text" />
      <ColorField v-model="theme.accentColor" :colors="kit?.colors ?? []" label="Accent (numbers, buttons, highlights)" />
    </div>

    <div class="space-y-4">
      <FontPicker v-model="theme.headingFont" :client-id="clientId" :fonts="fonts" label="Heading font" @added="emit('fontsChanged')" />
      <FontPicker v-model="theme.bodyFont" :client-id="clientId" :fonts="fonts" label="Body font" @added="emit('fontsChanged')" />
    </div>

    <div class="space-y-1.5">
      <Label class="text-xs font-normal text-muted-foreground">Text alignment</Label>
      <div class="grid grid-cols-2 rounded-md border border-input p-0.5 text-sm">
        <button v-for="a in (['left', 'center'] as const)" :key="a" type="button" class="rounded px-2 py-1" :class="theme.align === a ? 'bg-fern-wash font-medium' : 'text-graphite'" :aria-pressed="theme.align === a" @click="theme.align = a">
          {{ a === 'left' ? 'Left' : 'Centred' }}
        </button>
      </div>
    </div>

    <div class="space-y-3 border-t border-border/70 pt-5">
      <p class="text-xs text-muted-foreground">Show on slides</p>
      <label v-for="t in toggles" :key="t.key" class="flex items-center justify-between gap-3 text-sm">
        <span>{{ t.label }}</span>
        <Switch v-model="theme[t.key]" />
      </label>
    </div>

    <Button variant="outline" size="sm" class="w-full" @click="resetToBrand">Reset to brand kit</Button>
  </div>
</template>
