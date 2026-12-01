<script setup lang="ts">
import { Plus, X } from '@lucide/vue'

const props = withDefaults(defineProps<{ max?: number, label: string }>(), { max: 6 })
const model = defineModel<string[] | undefined>()
const items = computed(() => model.value ?? [])
const set = (i: number, v: string) => { model.value = items.value.map((x, j) => j === i ? v : x) }
</script>

<template>
  <div class="space-y-1.5">
    <Label class="text-xs font-normal text-muted-foreground">{{ label }}</Label>
    <div v-for="(item, i) in items" :key="i" class="flex gap-1.5">
      <Input :model-value="item" class="h-9" :aria-label="`${label} ${i + 1}`" @update:model-value="set(i, String($event))" />
      <Button variant="ghost" size="icon" class="size-9 shrink-0" :aria-label="`Remove point ${i + 1}`" @click="model = items.filter((_, j) => j !== i)"><X class="size-4" /></Button>
    </div>
    <Button v-if="items.length < props.max" variant="ghost" size="sm" @click="model = [...items, '']"><Plus class="size-4" /> Add point</Button>
  </div>
</template>
