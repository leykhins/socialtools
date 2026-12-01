<script setup lang="ts">
import { Plus, X } from '@lucide/vue'
import type { BrandColor, Gradient } from '~~/shared/slides'
import { gradientCss } from '~~/shared/slides'

const props = defineProps<{ colors: BrandColor[] }>()
const model = defineModel<Gradient>({ required: true })

const css = computed(() => gradientCss(model.value, { colors: props.colors }))
const update = (patch: Partial<Gradient>) => { model.value = { ...model.value, ...patch } }
const setStop = (i: number, patch: Partial<Gradient['stops'][number]>) => update({ stops: model.value.stops.map((s, j) => j === i ? { ...s, ...patch } : s) })
const addStop = () => update({ stops: [...model.value.stops, { color: model.value.stops.at(-1)?.color ?? '#ffffff', at: 100 }] })
const removeStop = (i: number) => update({ stops: model.value.stops.filter((_, j) => j !== i) })
</script>

<template>
  <div class="space-y-4">
    <div class="h-16 rounded-md ring-1 ring-black/5" :style="{ background: css }" />
    <div class="flex flex-wrap items-end gap-4">
      <div class="space-y-1.5">
        <Label class="text-xs font-normal text-muted-foreground">Type</Label>
        <div class="flex rounded-md border border-input p-0.5 text-sm">
          <button v-for="k in (['linear', 'radial'] as const)" :key="k" type="button" class="rounded px-3 py-1" :class="model.kind === k ? 'bg-fern-wash font-medium' : 'text-graphite'" @click="update({ kind: k })">
            {{ k === 'linear' ? 'Linear' : 'Radial' }}
          </button>
        </div>
      </div>
      <div v-if="model.kind === 'linear'" class="min-w-40 flex-1 space-y-1.5">
        <Label class="text-xs font-normal text-muted-foreground">Angle <span class="num">{{ model.angle }}°</span></Label>
        <input type="range" min="0" max="360" step="5" :value="model.angle" class="w-full accent-[var(--fern)]" @input="update({ angle: Number(($event.target as HTMLInputElement).value) })">
      </div>
    </div>
    <div class="space-y-3">
      <div v-for="(s, i) in model.stops" :key="i" class="flex items-end gap-3">
        <ColorField :model-value="s.color" :colors="colors" class="flex-1" @update:model-value="setStop(i, { color: $event ?? '#ffffff' })" />
        <div class="w-28 space-y-1">
          <Label class="text-xs font-normal text-muted-foreground">Position <span class="num">{{ s.at }}%</span></Label>
          <input type="range" min="0" max="100" :value="s.at" class="w-full accent-[var(--fern)]" @input="setStop(i, { at: Number(($event.target as HTMLInputElement).value) })">
        </div>
        <Button v-if="model.stops.length > 2" type="button" variant="ghost" size="icon" class="size-8" aria-label="Remove colour stop" @click="removeStop(i)"><X class="size-4" /></Button>
      </div>
      <Button v-if="model.stops.length < 4" type="button" variant="ghost" size="sm" @click="addStop"><Plus class="size-4" /> Add colour stop</Button>
    </div>
  </div>
</template>
