<script setup lang="ts">
import { Check } from '@lucide/vue'
import type { Platform } from '~/composables/useAnalytics'

await useWorkspace()
const client = useCurrentClient()
const { data: brand } = await useBrand(() => client.value?.id)
const { data } = await useClientPosts(() => client.value?.id)

const recent = computed(() => (data.value?.posts ?? []).slice(0, 5))

// Last 30 days of account numbers.
const { data: connections } = await useConnections(() => client.value?.id)
const { data: stats } = await useAnalytics(() => client.value?.id, 30)
const statDays = computed(() => dayRange(stats.value?.start ?? dayOffset(-29), stats.value?.end ?? dayOffset(0)))
const accountStats = computed(() => connections.value.map((c) => {
  const rows = (stats.value?.metrics ?? []).filter(r => r.connection_id === c.id)
  const byDay = new Map(rows.map(r => [r.day, r.impressions]))
  return {
    c,
    followers: followersAt(rows, statDays.value[statDays.value.length - 1]!),
    impressions: total(rows, 'impressions', statDays.value[0]!, statDays.value[statDays.value.length - 1]!),
    series: { id: c.id, label: PLATFORMS[c.platform as Platform].name, color: PLATFORMS[c.platform as Platform].color, values: statDays.value.map(d => byDay.get(d) ?? null) },
  }
}))

// What's still missing from the brand kit, so the first carousel looks right.
const setup = computed(() => {
  const kit = brand.value?.kit
  return [
    { label: 'Brand colours', done: (kit?.colors.length ?? 0) >= 2, hint: 'Add at least a primary and an accent colour' },
    { label: 'Fonts', done: !!kit && kit.heading_font.family !== 'Inter', hint: 'Choose heading and body fonts' },
    { label: 'Logo', done: !!(kit?.logo_dark_id || kit?.logo_light_id), hint: 'Upload a logo for light and dark backgrounds' },
    { label: 'Handle or website', done: !!(kit?.handle || kit?.website), hint: 'Shown in the slide footer' },
  ]
})
const setupLeft = computed(() => setup.value.filter(s => !s.done).length)
</script>

<template>
  <div v-if="client">
    <PageHeader :title="client.name" description="How this client's accounts are doing, and their latest posts.">
      <Button as-child><NuxtLink :to="`/c/${client.slug}/studio`">Open studio</NuxtLink></Button>
    </PageHeader>

    <div class="grid gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
      <section class="sheet p-6">
        <div class="flex items-start justify-between gap-4">
          <div>
            <h2>Account performance</h2>
            <p class="mt-1.5 text-sm text-muted-foreground">{{ connections.length ? 'Impressions by day over the last 30 days.' : `Connect ${client.name}'s LinkedIn, Facebook or Instagram to see followers, reach and post performance here.` }}</p>
          </div>
          <NuxtLink v-if="connections.length" :to="`/c/${client.slug}/analytics`" class="shrink-0 text-sm font-medium text-fern-deep hover:underline">Open analytics</NuxtLink>
        </div>
        <template v-if="connections.length">
          <ul class="mt-5 flex flex-wrap gap-x-8 gap-y-4">
            <li v-for="a in accountStats" :key="a.c.id" class="flex items-center gap-4">
              <AccountBadge :name="a.c.name" :platform="a.c.platform as Platform" :avatar-url="a.c.avatar_url" :size="28" :show-name="false" />
              <div>
                <p class="text-xs text-graphite">{{ PLATFORMS[a.c.platform as Platform].name }} followers</p>
                <p class="num text-lg font-semibold text-slate">{{ fmt(a.followers) }}</p>
              </div>
              <div>
                <p class="text-xs text-graphite">Impressions</p>
                <p class="num text-lg font-semibold text-slate">{{ fmt(a.impressions, true) }}</p>
              </div>
            </li>
          </ul>
          <LineChart class="mt-5" :series="accountStats.map(a => a.series)" :days="statDays" :height="180" label="Impressions by day for each account, last 30 days" />
        </template>
        <Button v-else class="mt-5" as-child><NuxtLink :to="`/c/${client.slug}/accounts`">Connect accounts</NuxtLink></Button>
      </section>

      <section class="sheet p-6">
        <h2>Brand kit</h2>
        <p class="mt-1.5 text-sm text-muted-foreground">
          {{ setupLeft === 0 ? 'Everything is set. New posts start in these colours and fonts.' : `${setupLeft} of 4 left to set up.` }}
        </p>
        <ul class="mt-5 space-y-3">
          <li v-for="s in setup" :key="s.label" class="flex gap-3">
            <span class="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full border" :class="s.done ? 'border-fern bg-fern text-white' : 'border-graphite/40'">
              <Check v-if="s.done" class="size-3" />
            </span>
            <span>
              <span class="block text-sm font-medium">{{ s.label }}</span>
              <span v-if="!s.done" class="block text-xs text-muted-foreground">{{ s.hint }}</span>
            </span>
          </li>
        </ul>
        <Button v-if="setupLeft" variant="outline" class="mt-6 w-full" as-child>
          <NuxtLink :to="`/c/${client.slug}/brand`">Set up brand kit</NuxtLink>
        </Button>
      </section>
    </div>

    <section class="mt-10">
      <div class="mb-5 flex items-end justify-between">
        <h2>Latest posts</h2>
        <NuxtLink v-if="recent.length" :to="`/c/${client.slug}/studio`" class="text-sm font-medium text-fern-deep hover:underline">See all posts</NuxtLink>
      </div>
      <div v-if="recent.length" class="flex flex-wrap gap-x-8 gap-y-10">
        <PostThumb v-for="p in recent" :key="p.id" :post="p" :client-slug="client.slug" :brand="brand" :width="180" />
      </div>
      <p v-else class="text-sm text-muted-foreground">No posts yet. Start one in the studio.</p>
    </section>
  </div>
</template>
