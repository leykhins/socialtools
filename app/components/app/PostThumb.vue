<script setup lang="ts">
import type { Slide, Theme, SizeKey } from '~~/shared/slides'
import { themeFromBrand } from '~~/shared/slides'
import type { PostRow, SlideRow } from '~/composables/useStudio'

/** A post card: its first slide, title and slide count. */
const props = defineProps<{
  post: PostRow & { slides: SlideRow[] }
  clientSlug: string
  brand: ReturnType<typeof useBrand>['data']['value']
  width?: number
}>()

const first = computed(() => [...props.post.slides].sort((a, b) => a.position - b.position)[0] as unknown as Slide | undefined)
const theme = computed<Theme>(() => ({ ...themeFromBrand(props.brand?.kit ?? null), ...(props.post.theme as Partial<Theme>) }))
const w = computed(() => props.width ?? 200)
</script>

<template>
  <NuxtLink :to="`/c/${clientSlug}/posts/${post.id}`" class="group block" :style="{ width: `${w}px` }">
    <div class="overflow-hidden rounded-[4px] ring-1 ring-black/5 transition group-hover:ring-2 group-hover:ring-fern">
      <ScaledSlide :size="post.size as SizeKey" :width="w">
        <SlideCanvas
          v-if="first"
          :slide="first" :theme="theme" :size="post.size as SizeKey"
          :kit="brand?.kit ?? null" :assets="brand?.assets ?? []" :fonts="brand?.fonts ?? []"
          :index="0" :total="post.slides.length"
        />
      </ScaledSlide>
    </div>
    <p class="mt-2.5 truncate text-sm font-medium text-slate">{{ post.title }}</p>
    <p class="flex items-center gap-2 text-xs text-muted-foreground">
      <span>{{ post.format === 'carousel' ? `${post.slides.length} slides` : 'Single post' }}</span>
      <span v-if="post.status !== 'draft'" class="rounded-[3px] bg-fern-wash px-1.5 py-px font-medium text-fern-deep">{{ post.status === 'ready' ? 'Ready' : 'Exported' }}</span>
    </p>
  </NuxtLink>
</template>
