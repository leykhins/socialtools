<script setup lang="ts">
const { data: ws, pending } = await useWorkspace()
watchEffect(() => {
  const first = ws.value?.clients[0]
  if (first) navigateTo(`/c/${first.slug}`, { replace: true })
})
</script>

<template>
  <div v-if="!pending && !ws?.clients.length" class="max-w-xl pt-10">
    <h1>Add your first client</h1>
    <p class="mt-2 text-muted-foreground">
      Each client gets a brand kit, an image library and projects for their campaigns. You can add more clients any time.
    </p>
    <Button as-child class="mt-6">
      <NuxtLink to="/clients/new">Add client</NuxtLink>
    </Button>
  </div>
</template>
