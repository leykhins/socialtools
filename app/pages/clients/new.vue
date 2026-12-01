<script setup lang="ts">
import { toast } from 'vue-sonner'

const db = useDb()
const { data: ws, refresh } = await useWorkspace()
const name = ref('')
const busy = ref(false)

async function create() {
  if (!ws.value?.id || !name.value.trim()) return
  busy.value = true
  let slug = slugify(name.value)
  if (ws.value.clients.some(c => c.slug === slug)) slug = `${slug}-${Math.random().toString(36).slice(2, 6)}`
  const { data, error } = await db.from('clients').insert({ workspace_id: ws.value.id, name: name.value.trim(), slug }).select().single()
  if (error || !data) {
    busy.value = false
    toast.error(`Couldn't add the client: ${error?.message ?? 'unknown error'}`)
    return
  }
  await db.from('projects').insert({ client_id: data.id, name: 'General', description: 'Everyday posts that are not part of a campaign.' })
  await refresh()
  toast.success(`Added ${data.name}`)
  await navigateTo(`/c/${data.slug}/brand`)
}
</script>

<template>
  <div class="max-w-lg">
    <PageHeader title="Add client" description="You'll set up their colours, fonts and logos next." />
    <form class="sheet space-y-5 p-6" @submit.prevent="create">
      <div class="space-y-1.5">
        <Label for="name">Client name</Label>
        <Input id="name" v-model="name" placeholder="Northshore Dental" required autofocus />
      </div>
      <div class="flex gap-2">
        <Button type="submit" :disabled="busy || !name.trim()">Add client</Button>
        <Button variant="ghost" as-child><NuxtLink to="/">Cancel</NuxtLink></Button>
      </div>
    </form>
  </div>
</template>
