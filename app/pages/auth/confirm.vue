<script setup lang="ts">
definePageMeta({ layout: false })
const user = useSupabaseUser()
watchEffect(() => { if (user.value) navigateTo('/') })
</script>

<template>
  <p class="p-12 text-sm text-muted-foreground">Signing you in…</p>
</template>
