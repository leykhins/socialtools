<script setup lang="ts">
import type { BrandKit, Slide, TemplateKey, Theme } from '~~/shared/slides'
import { TEMPLATES } from '~~/shared/slides'
import type { AssetRow } from '~/composables/useStudio'

/** Edits the selected slide: its template, text fields, image and optional per-slide look. */
const props = defineProps<{ kit: BrandKit | null, assets: AssetRow[], theme: Theme }>()
const slide = defineModel<Slide>({ required: true })

const def = computed(() => TEMPLATES[slide.value.template])
const images = computed(() => props.assets.filter(a => a.kind === 'image'))

function changeTemplate(t: TemplateKey) {
  // Keep what's been written; fill fields the new template needs from its sample.
  const sample = TEMPLATES[t].sample
  const content = { ...slide.value.content }
  for (const f of TEMPLATES[t].fields) {
    const v = content[f.key]
    if (v === undefined || (Array.isArray(v) && !v.length)) (content as Record<string, unknown>)[f.key] = structuredClone(sample[f.key])
  }
  slide.value = { ...slide.value, template: t, content }
}

const setField = (key: string, value: unknown) => { slide.value = { ...slide.value, content: { ...slide.value.content, [key]: value } } }

const ownBackground = computed({
  get: () => !!slide.value.style.background,
  set: (on: boolean) => {
    const style = { ...slide.value.style }
    if (on) style.background = structuredClone(toRaw(props.theme.background))
    else delete style.background
    slide.value = { ...slide.value, style }
  },
})
</script>

<template>
  <div class="space-y-6">
    <div class="space-y-1.5">
      <Label for="tpl" class="text-xs font-normal text-muted-foreground">Layout</Label>
      <NativeSelect id="tpl" :model-value="slide.template" class="h-9 w-full" @update:model-value="changeTemplate(String($event) as TemplateKey)">
        <option v-for="(t, key) in TEMPLATES" :key="key" :value="key">{{ t.label }}</option>
      </NativeSelect>
      <p class="text-xs text-muted-foreground">{{ def.description }}</p>
    </div>

    <div class="space-y-4">
      <template v-for="f in def.fields" :key="f.key">
        <ListField v-if="f.kind === 'list'" :model-value="slide.content[f.key] as string[]" :label="f.label" @update:model-value="setField(f.key, $event)" />
        <div v-else-if="f.kind === 'image'" class="space-y-1.5">
          <Label class="text-xs font-normal text-muted-foreground">{{ f.label }}</Label>
          <div v-if="images.length" class="grid max-h-44 grid-cols-4 gap-1.5 overflow-y-auto">
            <button v-for="a in images" :key="a.id" type="button" class="aspect-square overflow-hidden rounded-[3px] ring-offset-1"
                    :class="slide.content.imageId === a.id ? 'ring-2 ring-fern' : 'ring-1 ring-black/10'" :aria-label="a.name" @click="setField('imageId', a.id)">
              <img :src="publicUrl(a.path)!" alt="" class="size-full object-cover" loading="lazy">
            </button>
          </div>
          <p v-else class="text-sm text-muted-foreground">Upload photos in the library first.</p>
        </div>
        <div v-else class="space-y-1.5">
          <Label :for="`f-${f.key}`" class="text-xs font-normal text-muted-foreground">{{ f.label }}</Label>
          <Textarea v-if="f.kind === 'textarea'" :id="`f-${f.key}`" :model-value="(slide.content[f.key] as string) ?? ''" rows="3" class="resize-y text-[15px]" :placeholder="f.placeholder" @update:model-value="setField(f.key, $event)" />
          <Input v-else :id="`f-${f.key}`" :model-value="(slide.content[f.key] as string) ?? ''" class="h-9" :placeholder="f.placeholder" @update:model-value="setField(f.key, $event)" />
        </div>
      </template>
    </div>

    <div class="space-y-4 border-t border-border/70 pt-5">
      <label class="flex items-center justify-between gap-3 text-sm">
        <span>Different background on this slide</span>
        <Switch v-model="ownBackground" />
      </label>
      <BackgroundPicker v-if="slide.style.background" v-model="slide.style.background" :kit="kit" :assets="assets" />
      <ColorField v-model="slide.style.textColor" :colors="kit?.colors ?? []" label="Text colour on this slide" allow-empty />
    </div>
  </div>
</template>
