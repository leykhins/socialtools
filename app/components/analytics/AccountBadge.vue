<script setup lang="ts">
import type { Platform } from '~/composables/useAnalytics'

/** Account picture (or initial) with a small platform-coloured corner, plus the name. */
const props = withDefaults(defineProps<{ name: string, platform: Platform, avatarUrl?: string | null, handle?: string | null, size?: number, showName?: boolean }>(),
  { avatarUrl: null, handle: null, size: 32, showName: true })
const failed = ref(false)
const p = computed(() => PLATFORMS[props.platform])
</script>

<template>
  <span class="flex min-w-0 items-center gap-2.5">
    <span class="relative shrink-0" :style="{ width: `${size}px`, height: `${size}px` }">
      <img v-if="avatarUrl && !failed" :src="avatarUrl" alt="" class="size-full rounded-full object-cover ring-1 ring-black/10" referrerpolicy="no-referrer" @error="failed = true">
      <span v-else class="grid size-full place-items-center rounded-full bg-muted text-xs font-semibold text-graphite ring-1 ring-black/10">{{ name.slice(0, 1).toUpperCase() }}</span>
      <i class="absolute -bottom-0.5 -right-0.5 size-3 rounded-full ring-2 ring-sheet" :style="{ background: p.color }" />
    </span>
    <span v-if="showName" class="min-w-0">
      <span class="block truncate text-sm font-medium text-slate">{{ name }}</span>
      <span class="block truncate text-xs text-graphite">{{ p.name }}{{ handle ? ` · @${handle}` : '' }}</span>
    </span>
  </span>
</template>
