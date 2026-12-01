<script setup lang="ts">
import { SIZES } from '~~/shared/slides'
import type { SizeKey } from '~~/shared/slides'

/** Shows a slide at a given on-screen width while it renders at full export size underneath. */
const props = defineProps<{ size: SizeKey, width: number }>()
const dims = computed(() => SIZES[props.size])
const scale = computed(() => props.width / dims.value.w)
</script>

<template>
  <div class="relative overflow-hidden" :style="{ width: `${width}px`, height: `${dims.h * scale}px` }">
    <div class="absolute left-0 top-0 origin-top-left" :style="{ transform: `scale(${scale})` }">
      <slot />
    </div>
  </div>
</template>
