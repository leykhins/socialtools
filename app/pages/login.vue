<script setup lang="ts">
definePageMeta({ layout: false })

const supabase = useSupabaseClient()
const user = useSupabaseUser()
const route = useRoute()

const mode = ref<'signin' | 'signup'>(route.query.mode === 'signup' ? 'signup' : 'signin')
const email = ref('')
const password = ref('')
const busy = ref(false)
const error = ref('')
const ready = ref(false)
onMounted(() => { ready.value = true })

watchEffect(() => { if (user.value) navigateTo((route.query.next as string) || '/') })

async function submit() {
  error.value = ''
  busy.value = true
  const { error: e } = mode.value === 'signin'
    ? await supabase.auth.signInWithPassword({ email: email.value, password: password.value })
    : await supabase.auth.signUp({ email: email.value, password: password.value })
  busy.value = false
  if (e) {
    error.value = mode.value === 'signin'
      ? 'That email and password don\'t match an account.'
      : e.message
    return
  }
  navigateTo((route.query.next as string) || '/')
}
</script>

<template>
  <div class="grid min-h-svh lg:grid-cols-[minmax(0,1fr)_480px]">
    <!-- The light table, at rest: three slides waiting for their crop marks. -->
    <section class="relative hidden overflow-hidden bg-table lg:flex lg:flex-col lg:justify-between lg:p-12" aria-hidden="true">
      <AppWordmark />
      <div class="flex items-end gap-10 pl-6">
        <div v-for="(s, i) in [{ h: 300, c: '#508858' }, { h: 300, c: '#1d2420' }, { h: 300, c: '#fbfcfa' }]" :key="i" class="relative">
          <CropMarks :selected="i === 0" />
          <div class="w-60 p-6" :style="{ height: `${s.h}px`, background: s.c, color: i === 2 ? '#1d2420' : '#fff' }">
            <p class="text-xs opacity-70">{{ ['01', '02', '03'][i] }}</p>
            <p class="mt-24 text-[26px] leading-[1.05] font-bold tracking-tight">
              {{ ['From article to carousel', 'In the client\'s own colours', 'Ready to post'][i] }}
            </p>
          </div>
        </div>
      </div>
      <p class="max-w-md text-[15px] text-graphite">
        Build on-brand carousels and posts for every client, and see how their accounts are doing.
      </p>
    </section>

    <section class="flex items-center justify-center bg-sheet px-6 py-12">
      <form class="w-full max-w-sm" @submit.prevent="submit">
        <AppWordmark class="mb-10 lg:hidden" />
        <h1>{{ mode === 'signin' ? 'Sign in' : 'Create your account' }}</h1>
        <p class="mt-1 text-sm text-muted-foreground">
          {{ mode === 'signin' ? 'Welcome back.' : 'You\'ll get your own studio with room for every client.' }}
        </p>

        <div class="mt-8 space-y-4">
          <div class="space-y-1.5">
            <Label for="email">Email</Label>
            <Input id="email" v-model="email" type="email" autocomplete="email" required />
          </div>
          <div class="space-y-1.5">
            <Label for="password">Password</Label>
            <Input id="password" v-model="password" type="password" :autocomplete="mode === 'signin' ? 'current-password' : 'new-password'" minlength="6" required />
          </div>
        </div>

        <p v-if="error" class="mt-4 text-sm text-destructive" role="alert">{{ error }}</p>

        <Button type="submit" class="mt-6 h-10 w-full" :disabled="busy || !ready">
          {{ mode === 'signin' ? 'Sign in' : 'Create account' }}
        </Button>

        <p class="mt-6 text-sm text-muted-foreground">
          <template v-if="mode === 'signin'">
            New here?
            <button type="button" class="font-medium text-fern-deep underline-offset-4 hover:underline" @click="mode = 'signup'">Create an account</button>
          </template>
          <template v-else>
            Already have an account?
            <button type="button" class="font-medium text-fern-deep underline-offset-4 hover:underline" @click="mode = 'signin'">Sign in</button>
          </template>
        </p>
      </form>
    </section>
  </div>
</template>
