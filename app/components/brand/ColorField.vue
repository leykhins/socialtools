<script setup lang="ts">
import type { BrandColor } from '~~/shared/slides'
import { resolveColor } from '~~/shared/slides'

/**
 * Pick a colour: one of the client's brand swatches (stored as a brand reference, so it follows the kit)
 * or any custom hex.
 */
const props = defineProps<{ colors: BrandColor[], label?: string, allowEmpty?: boolean }>()
const model = defineModel<string | undefined>()

const hex = computed(() => resolveColor(model.value, { colors: props.colors }, '#ffffff'))
const isBrand = (c: BrandColor) => model.value === `brand:${c.id}`
</script>

<template>
  <div class="space-y-1.5">
    <Label v-if="label" class="text-xs font-normal text-muted-foreground">{{ label }}</Label>
    <div class="flex flex-wrap items-center gap-1.5">
      <button
        v-for="c in colors" :key="c.id" type="button"
        class="size-7 rounded-full ring-offset-2 ring-offset-sheet transition"
        :class="isBrand(c) ? 'ring-2 ring-fern' : 'ring-1 ring-black/10 hover:ring-graphite/50'"
        :style="{ background: c.hex }" :title="c.name" :aria-label="`${c.name} ${c.hex}`" :aria-pressed="isBrand(c)"
        @click="model = `brand:${c.id}`"
      />
      <label class="relative size-7 cursor-pointer overflow-hidden rounded-full ring-1 ring-black/10" :class="model && !model.startsWith('brand:') ? 'ring-2 ring-fern ring-offset-2 ring-offset-sheet' : ''" title="Custom colour">
        <span class="absolute inset-0" :style="{ background: model && !model.startsWith('brand:') ? hex : 'conic-gradient(#f43f5e, #f59e0b, #22c55e, #3b82f6, #a855f7, #f43f5e)' }" />
        <input type="color" class="absolute inset-0 cursor-pointer opacity-0" :value="hex" aria-label="Custom colour" @input="model = ($event.target as HTMLInputElement).value">
      </label>
      <button v-if="allowEmpty && model" type="button" class="ml-1 text-xs text-muted-foreground underline-offset-2 hover:underline" @click="model = undefined">Reset</button>
    </div>
  </div>
</template>
