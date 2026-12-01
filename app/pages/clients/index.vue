<script setup lang="ts">
import { toast } from 'vue-sonner'

const db = useDb()
const { data: ws, refresh } = await useWorkspace()
const editing = ref<string | null>(null)
const draft = ref('')

async function rename(id: string) {
  const { error } = await db.from('clients').update({ name: draft.value.trim() }).eq('id', id)
  if (error) return toast.error(error.message)
  editing.value = null
  await refresh()
  toast.success('Renamed')
}

async function remove(id: string, name: string) {
  if (!confirm(`Delete ${name}? Their brand kit, images, projects and posts are deleted too. This can't be undone.`)) return
  const { error } = await db.from('clients').delete().eq('id', id)
  if (error) return toast.error(error.message)
  await refresh()
  toast.success(`Deleted ${name}`)
}
</script>

<template>
  <div class="max-w-2xl">
    <PageHeader title="Clients" :description="`Everyone in ${ws?.name ?? 'your studio'}.`">
      <Button as-child><NuxtLink to="/clients/new">Add client</NuxtLink></Button>
    </PageHeader>
    <ul class="sheet divide-y divide-border/70">
      <li v-for="c in ws?.clients" :key="c.id" class="flex items-center gap-3 px-5 py-3.5">
        <template v-if="editing === c.id">
          <Input v-model="draft" class="h-8 flex-1" @keydown.enter="rename(c.id)" />
          <Button size="sm" @click="rename(c.id)">Save</Button>
          <Button size="sm" variant="ghost" @click="editing = null">Cancel</Button>
        </template>
        <template v-else>
          <NuxtLink :to="`/c/${c.slug}`" class="flex-1 font-medium hover:underline">{{ c.name }}</NuxtLink>
          <Button size="sm" variant="ghost" @click="editing = c.id; draft = c.name">Rename</Button>
          <Button size="sm" variant="ghost" class="text-destructive hover:text-destructive" @click="remove(c.id, c.name)">Delete</Button>
        </template>
      </li>
      <li v-if="!ws?.clients.length" class="px-5 py-6 text-sm text-muted-foreground">No clients yet.</li>
    </ul>
  </div>
</template>
