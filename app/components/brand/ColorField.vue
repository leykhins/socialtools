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
const isCustom = computed(() => !!model.value && !model.value.startsWith('brand:'))
/** The picker always edits a hex; starting from a brand swatch begins at that swatch's colour. */
const custom = computed({ get: () => hex.value, set: (v: string) => { model.value = v } })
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
      <Popover>
        <PopoverTrigger as-child>
          <button
            type="button" class="relative size-7 overflow-hidden rounded-full ring-offset-2 ring-offset-sheet transition"
            :class="isCustom ? 'ring-2 ring-fern' : 'ring-1 ring-black/10 hover:ring-graphite/50'"
            :title="isCustom ? `Custom colour ${hex}` : 'Custom colour'" aria-label="Custom colour"
          >
            <span class="absolute inset-0" :style="{ background: isCustom ? hex : 'conic-gradient(#f43f5e, #f59e0b, #22c55e, #3b82f6, #a855f7, #f43f5e)' }" />
          </button>
        </PopoverTrigger>
        <PopoverContent align="start" class="w-auto p-3">
          <ColorPicker v-model="custom" />
        </PopoverContent>
      </Popover>
      <button v-if="allowEmpty && model" type="button" class="ml-1 text-xs text-muted-foreground underline-offset-2 hover:underline" @click="model = undefined">Reset</button>
    </div>
  </div>
</template>
