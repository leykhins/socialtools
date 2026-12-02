<script setup lang="ts">
import { KeyRound, RefreshCw, Trash2 } from '@lucide/vue'
import { toast } from 'vue-sonner'
import type { ConnectionRow, Platform } from '~/composables/useAnalytics'

await useWorkspace()
const client = useCurrentClient()
const route = useRoute()
const router = useRouter()
const db = useDb()

const { data: connections, refresh } = await useConnections(() => client.value?.id)
const { data: status } = useFetch('/api/connect/status', { server: false, lazy: true })
const origin = useRequestURL().origin

// Back from Meta or LinkedIn: show the error, or the accounts to pick.
const flowError = ref(typeof route.query.error === 'string' ? route.query.error : '')
const picking = ref(false)
const pickLoading = ref(false)
const pending = ref<{ platform: Platform, externalId: string, name: string, handle: string | null, avatarUrl: string | null, connected: boolean }[]>([])
const chosen = ref<Set<string>>(new Set())
const saving = ref(false)

onMounted(async () => {
  if (!route.query.pick) return
  picking.value = true
  pickLoading.value = true
  try {
    const res = await $fetch('/api/connect/pending')
    pending.value = res.accounts
    chosen.value = new Set(res.accounts.filter(a => !a.connected).map(a => `${a.platform}:${a.externalId}`))
    if (!res.accounts.length) flowError.value = res.provider ? 'That login doesn\'t manage any Pages or accounts. Sign in as a Page admin and try again.' : 'The approval expired. Connect the account again.'
  }
  catch (e) {
    flowError.value = errorMessage(e)
  }
  finally {
    pickLoading.value = false
    if (!pending.value.length) picking.value = false
  }
})
watch(picking, (open) => {
  if (!open) router.replace({ query: {} })
})
function toggle(key: string) {
  const next = new Set(chosen.value)
  if (next.has(key)) next.delete(key)
  else next.add(key)
  chosen.value = next
}
async function savePicked() {
  if (!client.value) return
  saving.value = true
  try {
    const res = await $fetch('/api/connect/save', {
      method: 'POST',
      body: { clientId: client.value.id, accounts: [...chosen.value].map((k) => { const [platform, externalId] = k.split(':'); return { platform, externalId } }) },
    })
    picking.value = false
    await refresh()
    if (res.errors.length) toast.error(`Connected ${res.connected}, but ${res.errors.length} couldn't pull numbers yet. ${res.errors[0]}`)
    else toast.success(`Connected ${res.connected} account${res.connected === 1 ? '' : 's'} and pulled the last 90 days`)
  }
  catch (e) {
    toast.error(errorMessage(e))
  }
  finally {
    saving.value = false
  }
}

// Paste a token by hand (no agency app yet, or a token carried over from eos).
const tokenOpen = ref(false)
const tokenForm = reactive({ platform: 'facebook' as Platform, externalId: '', accessToken: '', refreshToken: '' })
const tokenBusy = ref(false)
const tokenError = ref('')
const ID_LABEL: Record<Platform, string> = { facebook: 'Facebook Page ID', instagram: 'Instagram account ID', linkedin: 'LinkedIn organization ID' }
async function saveToken() {
  if (!client.value) return
  tokenBusy.value = true
  tokenError.value = ''
  try {
    const res = await $fetch('/api/connect/token', { method: 'POST', body: { clientId: client.value.id, ...tokenForm, refreshToken: tokenForm.refreshToken || undefined } })
    tokenOpen.value = false
    Object.assign(tokenForm, { externalId: '', accessToken: '', refreshToken: '' })
    await refresh()
    if (res.ok) toast.success(`Connected ${res.name}`)
    else toast.error(`Connected ${res.name}, but the first pull failed. ${res.error}`)
  }
  catch (e) {
    tokenError.value = errorMessage(e)
  }
  finally {
    tokenBusy.value = false
  }
}

const busy = ref<string | null>(null)
async function syncOne(c: ConnectionRow) {
  busy.value = c.id
  try {
    const r = await $fetch(`/api/connections/${c.id}/sync`, { method: 'POST' })
    await refresh()
    if (r.ok) toast.success(`${c.name} is up to date`)
    else toast.error(r.error ?? 'Refresh failed.')
  }
  catch (e) {
    toast.error(errorMessage(e))
  }
  finally {
    busy.value = null
  }
}

const removing = ref<ConnectionRow | null>(null)
async function remove() {
  const c = removing.value
  if (!c) return
  const { error } = await db.from('social_connections').delete().eq('id', c.id)
  removing.value = null
  if (error) return toast.error(error.message)
  await refresh()
  toast.success(`Removed ${c.name} and its saved numbers`)
}

function statusOf(c: ConnectionRow) {
  if (c.status === 'expired') return { label: 'Reconnect needed', cls: 'bg-red-50 text-destructive ring-red-200' }
  if (c.status === 'error') return { label: 'Last refresh failed', cls: 'bg-amber-50 text-amber-900 ring-amber-200' }
  if (!c.last_synced_at) return { label: 'Waiting for first pull', cls: 'bg-muted text-graphite ring-border' }
  return { label: 'Connected', cls: 'bg-fern-wash text-fern-deep ring-fern/30' }
}
const when = (t: string | null) => (t ? new Date(t).toLocaleString('en-CA', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : 'never')
const startUrl = (provider: 'meta' | 'linkedin') => `/api/connect/${provider}/start?client=${client.value?.id}`
</script>

<template>
  <div v-if="client" class="max-w-4xl">
    <PageHeader title="Accounts" :description="`The social accounts ${client.name}'s analytics come from. Numbers refresh every morning, or whenever you press Refresh.`" />

    <div v-if="flowError" class="mb-6 flex items-start justify-between gap-4 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900" role="alert">
      <span>{{ flowError }}</span>
      <button type="button" class="shrink-0 text-xs font-medium underline" @click="flowError = ''; router.replace({ query: {} })">Dismiss</button>
    </div>

    <section v-if="connections.length" class="sheet divide-y divide-border/60">
      <div v-for="c in connections" :key="c.id" class="flex flex-wrap items-center gap-x-6 gap-y-3 px-5 py-4">
        <AccountBadge class="min-w-48 flex-1" :name="c.name" :platform="c.platform as Platform" :avatar-url="c.avatar_url" :handle="c.handle" :size="36" />
        <div class="min-w-48 flex-1 text-xs">
          <span class="inline-flex rounded-full px-2 py-0.5 font-medium ring-1" :class="statusOf(c).cls">{{ statusOf(c).label }}</span>
          <p class="mt-1 text-graphite">Last pulled {{ when(c.last_synced_at) }} · {{ c.method === 'token' ? 'pasted token' : 'connected by login' }}</p>
          <p v-if="c.last_error" class="mt-1 text-graphite">{{ c.last_error }}</p>
        </div>
        <div class="flex items-center gap-1.5">
          <Button v-if="c.status === 'expired' && c.method === 'oauth'" size="sm" as-child>
            <a :href="startUrl(c.platform === 'linkedin' ? 'linkedin' : 'meta')">Reconnect</a>
          </Button>
          <Button size="sm" variant="outline" :disabled="busy === c.id" @click="syncOne(c)">
            <RefreshCw class="size-3.5" :class="busy === c.id && 'animate-spin'" /> {{ busy === c.id ? 'Pulling…' : 'Refresh' }}
          </Button>
          <Button size="icon-sm" variant="ghost" :aria-label="`Remove ${c.name}`" @click="removing = c"><Trash2 class="size-4" /></Button>
        </div>
      </div>
    </section>

    <h2 class="mt-10">{{ connections.length ? 'Connect another account' : 'Connect an account' }}</h2>
    <div class="mt-4 grid gap-4 md:grid-cols-2">
      <div class="sheet flex flex-col p-5">
        <div class="flex items-center gap-2">
          <i class="size-2.5 rounded-full bg-facebook" /><i class="-ml-1 size-2.5 rounded-full bg-instagram" />
          <h3>Facebook and Instagram</h3>
        </div>
        <p class="mt-1.5 text-sm text-muted-foreground">Sign in with a Facebook account that manages the Page. Instagram professional accounts linked to the Page come along.</p>
        <div class="mt-auto pt-5">
          <Button v-if="status?.meta" as-child><a :href="startUrl('meta')">Connect with Facebook</a></Button>
          <template v-else>
            <Button disabled>Connect with Facebook</Button>
            <p class="mt-2 text-xs text-graphite">Needs <code>NUXT_META_APP_ID</code> and <code>NUXT_META_APP_SECRET</code> in <code>.env</code>.</p>
          </template>
        </div>
      </div>
      <div class="sheet flex flex-col p-5">
        <div class="flex items-center gap-2"><i class="size-2.5 rounded-full bg-linkedin" /><h3>LinkedIn</h3></div>
        <p class="mt-1.5 text-sm text-muted-foreground">Sign in as an admin of the LinkedIn Page. You'll pick which Pages to connect.</p>
        <div class="mt-auto pt-5">
          <Button v-if="status?.linkedin" as-child><a :href="startUrl('linkedin')">Connect with LinkedIn</a></Button>
          <template v-else>
            <Button disabled>Connect with LinkedIn</Button>
            <p class="mt-2 text-xs text-graphite">Needs <code>NUXT_LINKEDIN_CLIENT_ID</code> and <code>NUXT_LINKEDIN_CLIENT_SECRET</code> in <code>.env</code>.</p>
          </template>
        </div>
      </div>
    </div>

    <div class="mt-4 flex flex-wrap items-center gap-3 text-sm text-graphite">
      <Button variant="outline" size="sm" @click="tokenOpen = true"><KeyRound class="size-3.5" /> Use an access token</Button>
      <span>For a Page access token you already have, such as the one used in eos.</span>
    </div>

    <details class="mt-10 max-w-[70ch] text-sm text-graphite">
      <summary class="cursor-pointer font-medium text-slate">Setting up the apps</summary>
      <div class="mt-3 space-y-3">
        <p><strong class="text-slate">Meta.</strong> Create a Business app at developers.facebook.com with Facebook Login for Business. Add this redirect URL: <code class="break-all">{{ origin }}/api/connect/meta/callback</code>. Permissions used: pages_show_list, pages_read_engagement, read_insights, business_management, instagram_basic, instagram_manage_insights. Clients' Pages other than your own need App Review before they can connect.</p>
        <p><strong class="text-slate">LinkedIn.</strong> Create an app at linkedin.com/developers, linked to your company Page, and request the Community Management API. Add this redirect URL: <code class="break-all">{{ origin }}/api/connect/linkedin/callback</code>. Scopes used: r_organization_social and rw_organization_admin.</p>
        <p>Put the IDs and secrets in <code>.env</code> and restart the dev server.</p>
      </div>
    </details>

    <!-- Pick accounts after login -->
    <Dialog v-model:open="picking">
      <DialogContent class="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Choose accounts for {{ client.name }}</DialogTitle>
          <DialogDescription>The login can reach these. Connect only the ones that belong to this client.</DialogDescription>
        </DialogHeader>
        <p v-if="pickLoading" class="py-6 text-center text-sm text-muted-foreground">Finding Pages and accounts…</p>
        <ul v-else class="max-h-80 space-y-1 overflow-y-auto">
          <li v-for="a in pending" :key="`${a.platform}:${a.externalId}`">
            <label class="flex items-center gap-3 rounded-md px-2 py-2 hover:bg-muted">
              <Checkbox :model-value="chosen.has(`${a.platform}:${a.externalId}`)" @update:model-value="toggle(`${a.platform}:${a.externalId}`)" />
              <AccountBadge class="flex-1" :name="a.name" :platform="a.platform" :avatar-url="a.avatarUrl" :handle="a.handle" />
              <span v-if="a.connected" class="text-xs text-graphite">Connected</span>
            </label>
          </li>
        </ul>
        <DialogFooter>
          <Button :disabled="saving || !chosen.size" @click="savePicked">{{ saving ? 'Connecting and pulling numbers…' : `Connect ${chosen.size || ''}` }}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>

    <!-- Paste a token -->
    <Dialog v-model:open="tokenOpen">
      <DialogContent class="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Connect with an access token</DialogTitle>
          <DialogDescription>The token is checked against the account, then saved encrypted on the server.</DialogDescription>
        </DialogHeader>
        <form class="space-y-4" @submit.prevent="saveToken">
          <div class="space-y-1.5">
            <Label for="tk-platform">Platform</Label>
            <NativeSelect id="tk-platform" v-model="tokenForm.platform" class="h-9 w-full">
              <option value="facebook">Facebook Page</option>
              <option value="instagram">Instagram account</option>
              <option value="linkedin">LinkedIn Page</option>
            </NativeSelect>
          </div>
          <div class="space-y-1.5">
            <Label for="tk-id">{{ ID_LABEL[tokenForm.platform] }}</Label>
            <Input id="tk-id" v-model="tokenForm.externalId" inputmode="numeric" autocomplete="off" placeholder="Numbers only" />
          </div>
          <div class="space-y-1.5">
            <Label for="tk-token">{{ tokenForm.platform === 'linkedin' ? 'Access token' : 'Page access token' }}</Label>
            <Textarea id="tk-token" v-model="tokenForm.accessToken" rows="3" autocomplete="off" spellcheck="false" class="font-mono text-xs" />
            <p v-if="tokenForm.platform === 'instagram'" class="text-xs text-graphite">Use the token of the Facebook Page the Instagram account is linked to.</p>
          </div>
          <div v-if="tokenForm.platform === 'linkedin'" class="space-y-1.5">
            <Label for="tk-refresh">Refresh token <span class="font-normal text-muted-foreground">(optional)</span></Label>
            <Textarea id="tk-refresh" v-model="tokenForm.refreshToken" rows="2" autocomplete="off" spellcheck="false" class="font-mono text-xs" />
            <p class="text-xs text-graphite">Renewing also needs the LinkedIn client ID and secret in <code>.env</code>.</p>
          </div>
          <p v-if="tokenError" class="text-sm text-destructive" role="alert">{{ tokenError }}</p>
          <DialogFooter>
            <Button type="submit" :disabled="tokenBusy || !tokenForm.externalId || tokenForm.accessToken.length < 20">{{ tokenBusy ? 'Checking and pulling numbers…' : 'Connect' }}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>

    <!-- Confirm removal -->
    <Dialog :open="!!removing" @update:open="v => { if (!v) removing = null }">
      <DialogContent class="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>Remove {{ removing?.name }}?</DialogTitle>
          <DialogDescription>This deletes the saved token and all the numbers pulled for this account. It can't be undone, but you can connect it again and pull the last 90 days.</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" @click="removing = null">Keep it</Button>
          <Button variant="destructive" @click="remove">Remove</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  </div>
</template>
