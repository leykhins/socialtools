<script setup lang="ts">
/**
 * Print-style crop marks: two short lines at each corner, offset from the slide,
 * marking the exact bounds the export will cut. Fern when the slide is selected.
 */
withDefaults(defineProps<{ selected?: boolean, gap?: number, len?: number }>(), { selected: false, gap: 6, len: 14 })
</script>

<template>
  <svg class="pointer-events-none absolute inset-0 size-full overflow-visible" aria-hidden="true">
    <g :stroke="selected ? 'var(--fern)' : '#9aa39c'" stroke-width="1.5" fill="none" class="transition-[stroke] duration-150">
      <!-- top-left -->
      <line :x1="-gap - len" y1="0" :x2="-gap" y2="0" />
      <line x1="0" :y1="-gap - len" x2="0" :y2="-gap" />
      <!-- top-right -->
      <svg x="100%" y="0" overflow="visible"><line :x1="gap" y1="0" :x2="gap + len" y2="0" /><line x1="0" :y1="-gap - len" x2="0" :y2="-gap" /></svg>
      <!-- bottom-left -->
      <svg x="0" y="100%" overflow="visible"><line :x1="-gap - len" y1="0" :x2="-gap" y2="0" /><line x1="0" :y1="gap" x2="0" :y2="gap + len" /></svg>
      <!-- bottom-right -->
      <svg x="100%" y="100%" overflow="visible"><line :x1="gap" y1="0" :x2="gap + len" y2="0" /><line x1="0" :y1="gap" x2="0" :y2="gap + len" /></svg>
    </g>
  </svg>
</template>
