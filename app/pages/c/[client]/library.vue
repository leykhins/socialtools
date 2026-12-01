<script setup lang="ts">
import { toast } from 'vue-sonner'
import { Trash2, Upload } from '@lucide/vue'

await useWorkspace()
const client = useCurrentClient()
const { data: brand, refresh } = await useBrand(() => client.value?.id)
const filter = ref<'all' | 'image' | 'logo'>('all')
const assets = computed(() => (brand.value?.assets ?? []).filter(a => filter.value === 'all' || a.kind === filter.value))

const busy = ref(0)
const dragging = ref(false)

async function upload(files: FileList | File[] | null | undefined) {
  if (!files || !client.value) return
  const list = [...files].filter(f => f.type.startsWith('image/'))
  if (!list.length) return toast.error('Only image files can go in the library.')
  busy.value = list.length
  let failed = 0
  await Promise.all(list.map(f => uploadAsset(client.value!.id, f).catch(() => { failed++ }).finally(() => busy.value--)))
  await refresh()
  if (failed) toast.error(`${failed} of ${list.length} images didn't upload.`)
  else toast.success(list.length === 1 ? 'Image added' : `${list.length} images added`)
}

async function remove(a: { id: string, path: string, name: string }) {
  if (!confirm(`Delete ${a.name}? Slides using it will show an empty image.`)) return
  try {
    await deleteAsset(a)
    await refresh()
    toast.success('Image deleted')
  }
  catch (e) { toast.error((e as Error).message) }
}

function onDrop(e: DragEvent) {
  dragging.value = false
  upload(e.dataTransfer?.files)
}
</script>

<template>
  <div v-if="client" @dragover.prevent="dragging = true" @dragleave.self="dragging = false" @drop.prevent="onDrop">
    <PageHeader title="Library" :description="`Photos and logos for ${client.name}. Use them as slide images or backgrounds.`">
      <Button as="label" class="cursor-pointer">
        <Upload class="size-4" /> {{ busy ? `Uploading ${busy}…` : 'Upload images' }}
        <input type="file" accept="image/*" multiple class="sr-only" @change="upload(($event.target as HTMLInputElement).files)">
      </Button>
    </PageHeader>

    <div class="mb-6 flex gap-1 text-sm" role="tablist" aria-label="Filter">
      <button v-for="f in (['all', 'image', 'logo'] as const)" :key="f" role="tab" :aria-selected="filter === f"
              class="rounded-md px-3 py-1.5" :class="filter === f ? 'bg-fern-wash font-medium text-slate' : 'text-graphite hover:text-slate'" @click="filter = f">
        {{ { all: 'Everything', image: 'Photos', logo: 'Logos' }[f] }}
      </button>
    </div>

    <div
      v-if="assets.length"
      class="grid grid-cols-[repeat(auto-fill,minmax(180px,1fr))] gap-5 rounded-lg transition"
      :class="dragging ? 'outline-2 outline-dashed outline-fern outline-offset-8' : ''"
    >
      <figure v-for="a in assets" :key="a.id" class="group">
        <div class="relative aspect-square overflow-hidden rounded-md bg-sheet ring-1 ring-black/5" :class="a.kind === 'logo' ? 'p-6' : ''">
          <img :src="publicUrl(a.path)!" :alt="a.name" loading="lazy" class="size-full" :class="a.kind === 'logo' ? 'object-contain' : 'object-cover'">
          <Button variant="secondary" size="icon" class="absolute right-2 top-2 size-8 opacity-0 transition group-hover:opacity-100 focus-visible:opacity-100" :aria-label="`Delete ${a.name}`" @click="remove(a)">
            <Trash2 class="size-4" />
          </Button>
        </div>
        <figcaption class="mt-2 truncate text-sm">{{ a.name }}</figcaption>
        <p v-if="a.width" class="num text-xs text-muted-foreground">{{ a.width }} × {{ a.height }}</p>
      </figure>
    </div>
    <label
      v-else
      class="grid h-64 max-w-2xl cursor-pointer place-items-center rounded-lg border-2 border-dashed text-center transition"
      :class="dragging ? 'border-fern bg-fern-wash' : 'border-graphite/25 hover:border-fern'"
    >
      <span>
        <Upload class="mx-auto size-6 text-fern" />
        <span class="mt-3 block font-medium">Drop images here, or choose files</span>
        <span class="mt-1 block text-sm text-muted-foreground">JPG, PNG, WebP or SVG</span>
      </span>
      <input type="file" accept="image/*" multiple class="sr-only" @change="upload(($event.target as HTMLInputElement).files)">
    </label>
  </div>
</template>
