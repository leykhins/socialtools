<script setup lang="ts">
import { BarChart3, ChevronsUpDown, FileText, Home, Image, LayoutGrid, Link2, LogOut, Palette, Plus, Check } from '@lucide/vue'

const { data: ws } = useWorkspace()
const client = useCurrentClient()
const supabase = useSupabaseClient()
const route = useRoute()

const nav = computed(() => {
  const c = client.value
  if (!c) return []
  const base = `/c/${c.slug}`
  return [
    { to: base, label: 'Overview', icon: Home, exact: true },
    { to: `${base}/analytics`, label: 'Analytics', icon: BarChart3 },
    { to: `${base}/studio`, label: 'Studio', icon: LayoutGrid },
    { to: `${base}/content`, label: 'Content', icon: FileText },
    { to: `${base}/brand`, label: 'Brand', icon: Palette },
    { to: `${base}/library`, label: 'Library', icon: Image },
    { to: `${base}/accounts`, label: 'Accounts', icon: Link2 },
  ]
})

function isActive(item: { to: string, exact?: boolean }) {
  return item.exact ? route.path === item.to : route.path.startsWith(item.to)
}

async function signOut() {
  await supabase.auth.signOut()
  await navigateTo('/login')
}

const initials = (name: string) => name.split(/\s+/).map(w => w[0]).join('').slice(0, 2).toUpperCase()
</script>

<template>
  <div class="flex min-h-svh">
    <aside class="sticky top-0 hidden h-svh w-60 shrink-0 flex-col border-r border-sidebar-border px-3 py-5 md:flex">
      <NuxtLink to="/" class="px-2">
        <AppWordmark />
      </NuxtLink>

      <DropdownMenu>
        <DropdownMenuTrigger as-child>
          <button class="mt-6 flex w-full items-center gap-2.5 rounded-md border border-sidebar-border bg-sheet px-2.5 py-2 text-left hover:border-graphite/40">
            <span v-if="client" class="grid size-7 shrink-0 place-items-center rounded-[5px] bg-slate text-[11px] font-bold text-white">{{ initials(client.name) }}</span>
            <span class="min-w-0 flex-1">
              <span class="block truncate text-sm font-semibold text-slate">{{ client?.name ?? 'Choose a client' }}</span>
              <span class="block truncate text-xs text-muted-foreground">{{ ws?.name }}</span>
            </span>
            <ChevronsUpDown class="size-4 text-muted-foreground" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" class="w-56">
          <DropdownMenuLabel class="text-xs font-normal text-muted-foreground">Clients</DropdownMenuLabel>
          <DropdownMenuItem v-for="c in ws?.clients" :key="c.id" as-child>
            <NuxtLink :to="`/c/${c.slug}`" class="flex items-center gap-2">
              <span class="flex-1 truncate">{{ c.name }}</span>
              <Check v-if="c.id === client?.id" class="size-4 text-fern" />
            </NuxtLink>
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem as-child>
            <NuxtLink to="/clients/new" class="flex items-center gap-2"><Plus class="size-4" /> Add client</NuxtLink>
          </DropdownMenuItem>
          <DropdownMenuItem as-child>
            <NuxtLink to="/clients">Manage clients</NuxtLink>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <nav v-if="nav.length" class="mt-6 flex flex-col gap-0.5" aria-label="Client">
        <NuxtLink
          v-for="item in nav" :key="item.to" :to="item.to"
          class="flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm font-medium transition-colors"
          :class="isActive(item) ? 'bg-fern-wash text-slate' : 'text-graphite hover:bg-sidebar-accent hover:text-slate'"
          :aria-current="isActive(item) ? 'page' : undefined"
        >
          <component :is="item.icon" class="size-4" :class="isActive(item) ? 'text-fern' : ''" />
          {{ item.label }}
        </NuxtLink>
      </nav>

      <button class="mt-auto flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm text-graphite hover:bg-sidebar-accent hover:text-slate" @click="signOut">
        <LogOut class="size-4" /> Sign out
      </button>
    </aside>

    <div class="flex min-w-0 flex-1 flex-col">
      <!-- Mobile top bar -->
      <header class="flex items-center justify-between gap-5 border-b border-sidebar-border px-4 py-3 md:hidden">
        <AppWordmark />
        <nav class="-mr-4 flex min-w-0 gap-3 overflow-x-auto pr-4 text-sm whitespace-nowrap">
          <NuxtLink v-for="item in nav" :key="item.to" :to="item.to" :class="isActive(item) ? 'font-semibold text-slate' : 'text-graphite'">{{ item.label }}</NuxtLink>
        </nav>
      </header>
      <main class="flex-1 px-4 py-6 md:px-10 md:py-8">
        <slot />
      </main>
    </div>
  </div>
</template>
