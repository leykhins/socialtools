<script setup lang="ts">
import { ArrowDownRight, ArrowUpRight, ExternalLink, RefreshCw } from '@lucide/vue'
import { toast } from 'vue-sonner'
import type { ChartSeries } from '~/components/analytics/LineChart.vue'
import type { ConnectionRow, DayMetric, DayRow, Platform } from '~/composables/useAnalytics'

await useWorkspace()
const client = useCurrentClient()
const route = useRoute()
const router = useRouter()

const RANGES = [7, 30, 90] as const
const days = computed<number>({
  get: () => (RANGES as readonly number[]).includes(Number(route.query.days)) ? Number(route.query.days) : 30,
  set: v => router.replace({ query: { ...route.query, days: v === 30 ? undefined : String(v) } }),
})
const { data: connections, refresh: refreshConnections } = await useConnections(() => client.value?.id)
const { data, refresh } = await useAnalytics(() => client.value?.id, days)

// Platform filter: only platforms this client has connected.
const platforms = computed(() => [...new Set(connections.value.map(c => c.platform as Platform))])
const only = ref<Platform | 'all'>('all')
const shown = computed(() => connections.value.filter(c => only.value === 'all' || c.platform === only.value))

const range = computed(() => dayRange(data.value?.start ?? dayOffset(-29), data.value?.end ?? dayOffset(0)))
const prevEnd = computed(() => dayOffset(-1, new Date(`${range.value[0]}T00:00:00Z`)))
const rowsBy = computed(() => {
  const m = new Map<string, DayRow[]>()
  for (const r of data.value?.metrics ?? []) (m.get(r.connection_id) ?? m.set(r.connection_id, []).get(r.connection_id)!).push(r)
  return m
})
const rows = (c: ConnectionRow) => rowsBy.value.get(c.id) ?? []

/** Sum over the shown accounts; null when none of them reported it. */
function across(fn: (c: ConnectionRow) => number | null) {
  const vals = shown.value.map(fn).filter((v): v is number => v !== null)
  return vals.length ? vals.reduce((a, b) => a + b, 0) : null
}

const kpis = computed(() => {
  const start = range.value[0]!
  const end = range.value[range.value.length - 1]!
  const prevStart = data.value?.prevStart ?? start
  const sumFor = (m: DayMetric, a: string, b: string) => across(c => total(rows(c), m, a, b))
  const followers = across(c => followersAt(rows(c), end))
  const followersBefore = across(c => followersAt(rows(c), prevEnd.value))
  const imp = sumFor('impressions', start, end)
  const eng = sumFor('engagements', start, end)
  const impPrev = sumFor('impressions', prevStart, prevEnd.value)
  const engPrev = sumFor('engagements', prevStart, prevEnd.value)
  const rate = imp ? (eng ?? 0) / imp : null
  const ratePrev = impPrev ? (engPrev ?? 0) / impPrev : null
  return [
    { label: 'Followers', value: fmt(followers), change: followers !== null && followersBefore !== null ? followers - followersBefore : null, kind: 'count' as const, note: 'gained this period' },
    { label: 'Impressions', value: fmt(imp, true), change: pctChange(imp, impPrev), kind: 'pct' as const },
    { label: 'Reach', value: fmt(sumFor('reach', start, end), true), change: pctChange(sumFor('reach', start, end), sumFor('reach', prevStart, prevEnd.value)), kind: 'pct' as const },
    { label: 'Engagements', value: fmt(eng, true), change: pctChange(eng, engPrev), kind: 'pct' as const },
    { label: 'Engagement rate', value: fmtPct(rate), change: rate !== null && ratePrev !== null ? rate - ratePrev : null, kind: 'points' as const },
  ]
})

function changeText(k: { change: number | null, kind: 'count' | 'pct' | 'points' }) {
  if (k.change === null) return ''
  const sign = k.change > 0 ? '+' : k.change < 0 ? '−' : ''
  const abs = Math.abs(k.change)
  return k.kind === 'count' ? `${sign}${fmt(abs)}` : k.kind === 'pct' ? `${sign}${(abs * 100).toFixed(abs < 0.1 ? 1 : 0)}%` : `${sign}${(abs * 100).toFixed(1)} pts`
}

const colourFor = (c: ConnectionRow) => PLATFORMS[c.platform as Platform].color
/** A line's label: the platform, or the account name when a client has two on one platform. */
function seriesLabel(c: ConnectionRow) {
  const twin = connections.value.filter(o => o.platform === c.platform).length > 1
  return twin ? c.name : PLATFORMS[c.platform as Platform].name
}

const followerSeries = computed<ChartSeries[]>(() => shown.value.map((c) => {
  const byDay = new Map(rows(c).map(r => [r.day, r.followers]))
  let last: number | null = null
  return {
    id: c.id, label: seriesLabel(c), color: colourFor(c),
    values: range.value.map((d) => { const v = byDay.get(d); if (typeof v === 'number') last = v; return byDay.has(d) || last !== null ? last : null }),
  }
}))

const METRICS: { key: DayMetric, label: string }[] = [
  { key: 'impressions', label: 'Impressions' },
  { key: 'reach', label: 'Reach' },
  { key: 'engagements', label: 'Engagements' },
]
const metric = ref<DayMetric>('impressions')
const metricSeries = computed<ChartSeries[]>(() => shown.value.map((c) => {
  const byDay = new Map(rows(c).map(r => [r.day, r[metric.value]]))
  return { id: c.id, label: seriesLabel(c), color: colourFor(c), values: range.value.map(d => byDay.get(d) ?? null) }
}))

const table = computed(() => connections.value.map((c) => {
  const start = range.value[0]!
  const end = range.value[range.value.length - 1]!
  const r = rows(c)
  const imp = total(r, 'impressions', start, end)
  const eng = total(r, 'engagements', start, end)
  const f = followersAt(r, end)
  const fBefore = followersAt(r, prevEnd.value)
  const posts = (data.value?.posts ?? []).filter(p => p.connection_id === c.id)
  const postEng = posts.map(p => p.engagements).filter((v): v is number => v !== null)
  return {
    c, followers: f, gain: f !== null && fBefore !== null ? f - fBefore : total(r, 'follower_gain', start, end),
    imp, reach: total(r, 'reach', start, end), eng, rate: imp ? (eng ?? 0) / imp : null,
    posts: posts.length, perPost: postEng.length ? postEng.reduce((a, b) => a + b, 0) / postEng.length : null,
  }
}))

const connById = computed(() => new Map(connections.value.map(c => [c.id, c])))
const topPosts = computed(() => (data.value?.posts ?? [])
  .filter(p => shown.value.some(c => c.id === p.connection_id))
  .sort((a, b) => (b.engagements ?? -1) - (a.engagements ?? -1) || b.published_at.localeCompare(a.published_at))
  .slice(0, 8))

const lastSynced = computed(() => {
  const t = connections.value.map(c => c.last_synced_at).filter(Boolean).sort().pop()
  return t ? new Date(t).toLocaleString('en-CA', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : null
})
const problems = computed(() => connections.value.filter(c => c.status !== 'active'))

const syncing = ref(false)
async function syncAll() {
  syncing.value = true
  let failed = 0
  for (const c of connections.value) {
    const r = await $fetch<{ ok: boolean }>(`/api/connections/${c.id}/sync`, { method: 'POST' }).catch(() => ({ ok: false }))
    if (!r.ok) failed++
  }
  await Promise.all([refresh(), refreshConnections()])
  syncing.value = false
  if (failed) toast.error(`${failed} account${failed > 1 ? 's' : ''} couldn't refresh. See Accounts for details.`)
  else toast.success('Numbers are up to date')
}
</script>

<template>
  <div v-if="client">
    <PageHeader title="Analytics" :description="lastSynced ? `Account numbers for ${client.name}. Last pulled ${lastSynced}; refreshed daily.` : `Account numbers for ${client.name}.`">
      <div v-if="connections.length" class="flex rounded-md border border-input bg-sheet p-0.5 text-sm" role="group" aria-label="Period">
        <button v-for="r in RANGES" :key="r" type="button" class="num rounded px-2.5 py-1" :class="days === r ? 'bg-fern-wash font-medium text-slate' : 'text-graphite hover:text-slate'" :aria-pressed="days === r" @click="days = r">
          {{ r }} days
        </button>
      </div>
      <Button v-if="connections.length" variant="outline" :disabled="syncing" @click="syncAll">
        <RefreshCw class="size-4" :class="syncing && 'animate-spin'" /> {{ syncing ? 'Refreshing…' : 'Refresh' }}
      </Button>
    </PageHeader>

    <section v-if="!connections.length" class="sheet max-w-2xl p-8">
      <h2>No accounts connected yet</h2>
      <p class="mt-2 text-sm text-muted-foreground">
        Connect {{ client.name }}'s LinkedIn Page, Facebook Page or Instagram account to see followers, reach, impressions and how each post did.
      </p>
      <Button class="mt-6" as-child><NuxtLink :to="`/c/${client.slug}/accounts`">Connect accounts</NuxtLink></Button>
    </section>

    <template v-else>
      <div v-if="problems.length" class="mb-6 rounded-md border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-950">
        {{ problems.map(p => p.name).join(', ') }} {{ problems.length > 1 ? 'need' : 'needs' }} attention, so {{ problems.length > 1 ? 'their' : 'its' }} numbers may be out of date.
        <NuxtLink :to="`/c/${client.slug}/accounts`" class="font-medium underline">Check accounts</NuxtLink>
      </div>

      <div v-if="platforms.length > 1" class="mb-5 flex flex-wrap gap-1.5" role="group" aria-label="Platform">
        <button type="button" class="rounded-full border px-3 py-1 text-sm" :class="only === 'all' ? 'border-fern bg-fern-wash font-medium' : 'border-border bg-sheet text-graphite'" :aria-pressed="only === 'all'" @click="only = 'all'">All platforms</button>
        <button v-for="p in platforms" :key="p" type="button" class="flex items-center gap-1.5 rounded-full border px-3 py-1 text-sm"
                :class="only === p ? 'border-fern bg-fern-wash font-medium' : 'border-border bg-sheet text-graphite'" :aria-pressed="only === p" @click="only = p">
          <i class="size-2 rounded-full" :style="{ background: PLATFORMS[p].color }" />{{ PLATFORMS[p].name }}
        </button>
      </div>

      <!-- Headline numbers -->
      <dl class="grid grid-cols-2 gap-px overflow-hidden rounded-[10px] border border-border/70 bg-border/70 sm:grid-cols-3 xl:grid-cols-5">
        <div v-for="k in kpis" :key="k.label" class="bg-sheet px-5 py-4 last:col-span-2 sm:last:col-span-1">
          <dt class="text-xs text-graphite">{{ k.label }}</dt>
          <dd class="num mt-1 text-[26px] leading-tight font-semibold tracking-tight text-slate">{{ k.value }}</dd>
          <dd class="mt-1 flex h-4 items-center gap-1 overflow-hidden text-xs whitespace-nowrap" :class="k.change === null ? 'text-graphite' : k.change >= 0 ? 'text-fern-deep' : 'text-destructive'">
            <template v-if="k.change !== null">
              <ArrowUpRight v-if="k.change >= 0" class="size-3.5" /><ArrowDownRight v-else class="size-3.5" />
              <span class="num font-medium">{{ changeText(k) }}</span>
              <span class="truncate text-graphite">{{ k.note ?? `vs prior ${days} days` }}</span>
            </template>
          </dd>
        </div>
      </dl>

      <div class="mt-6 grid gap-6 2xl:grid-cols-2">
        <section class="sheet p-6">
          <h2>Audience growth</h2>
          <p class="mt-1 text-sm text-muted-foreground">Followers at the end of each day.</p>
          <LineChart class="mt-5" :series="followerSeries" :days="range" :zero="false" label="Followers by day for each account" />
        </section>

        <section class="sheet p-6">
          <div class="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2>Reach and impressions</h2>
              <p class="mt-1 text-sm text-muted-foreground">
                {{ metric === 'reach' ? 'People reached each day. A person seen on two days counts twice.' : metric === 'impressions' ? 'Times posts and the page were seen each day.' : 'Reactions, comments, shares and clicks each day.' }}
              </p>
            </div>
            <div class="flex rounded-md border border-input p-0.5 text-sm" role="group" aria-label="Measure">
              <button v-for="m in METRICS" :key="m.key" type="button" class="rounded px-2.5 py-1" :class="metric === m.key ? 'bg-fern-wash font-medium text-slate' : 'text-graphite hover:text-slate'" :aria-pressed="metric === m.key" @click="metric = m.key">{{ m.label }}</button>
            </div>
          </div>
          <LineChart class="mt-5" :series="metricSeries" :days="range" :label="`${METRICS.find(m => m.key === metric)?.label} by day for each account`" />
        </section>
      </div>

      <!-- Cross-platform comparison -->
      <section class="sheet mt-6 overflow-hidden">
        <div class="px-6 pt-6 pb-4">
          <h2>Platforms side by side</h2>
          <p class="mt-1 text-sm text-muted-foreground">Totals for the last {{ days }} days.</p>
        </div>
        <div class="overflow-x-auto">
          <table class="w-full min-w-[760px] text-sm">
            <thead>
              <tr class="border-y border-border/70 bg-muted/60 text-left text-xs text-graphite">
                <th class="px-6 py-2.5 font-medium">Account</th>
                <th class="px-3 py-2.5 text-right font-medium">Followers</th>
                <th class="px-3 py-2.5 text-right font-medium">Gained</th>
                <th class="px-3 py-2.5 text-right font-medium">Impressions</th>
                <th class="px-3 py-2.5 text-right font-medium">Reach</th>
                <th class="px-3 py-2.5 text-right font-medium">Engagements</th>
                <th class="px-3 py-2.5 text-right font-medium">Eng. rate</th>
                <th class="px-3 py-2.5 text-right font-medium">Posts</th>
                <th class="px-6 py-2.5 text-right font-medium">Eng. per post</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="r in table" :key="r.c.id" class="border-b border-border/50 last:border-0">
                <td class="px-6 py-3"><AccountBadge :name="r.c.name" :platform="r.c.platform as Platform" :avatar-url="r.c.avatar_url" :handle="r.c.handle" :size="28" /></td>
                <td class="num px-3 py-3 text-right font-medium">{{ fmt(r.followers) }}</td>
                <td class="num px-3 py-3 text-right" :class="(r.gain ?? 0) < 0 ? 'text-destructive' : ''">{{ r.gain === null ? '–' : `${r.gain > 0 ? '+' : ''}${fmt(r.gain)}` }}</td>
                <td class="num px-3 py-3 text-right">{{ fmt(r.imp) }}</td>
                <td class="num px-3 py-3 text-right">{{ fmt(r.reach) }}</td>
                <td class="num px-3 py-3 text-right">{{ fmt(r.eng) }}</td>
                <td class="num px-3 py-3 text-right">{{ fmtPct(r.rate) }}</td>
                <td class="num px-3 py-3 text-right">{{ r.posts }}</td>
                <td class="num px-6 py-3 text-right">{{ r.perPost === null ? '–' : fmt(r.perPost) }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <!-- Post performance -->
      <section class="mt-10">
        <div class="mb-5">
          <h2>Top posts</h2>
          <p class="mt-1 text-sm text-muted-foreground">Posts published in the last {{ days }} days, by engagements. Numbers are lifetime totals as of the last refresh.</p>
        </div>
        <p v-if="!topPosts.length" class="text-sm text-muted-foreground">No posts in this period.</p>
        <ol v-else class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <li v-for="(p, i) in topPosts" :key="p.external_id" class="sheet flex flex-col overflow-hidden">
            <div class="relative aspect-[4/3] bg-muted">
              <img v-if="p.image_url" :src="p.image_url" alt="" class="size-full object-cover" loading="lazy" referrerpolicy="no-referrer">
              <p v-else class="line-clamp-6 p-4 pt-11 text-sm text-graphite">{{ p.text || 'No text' }}</p>
              <span class="num absolute top-2 left-2 grid size-6 place-items-center rounded-full bg-sheet/95 text-xs font-semibold text-slate ring-1 ring-black/10">{{ i + 1 }}</span>
            </div>
            <div class="flex flex-1 flex-col p-4">
              <div class="flex items-center justify-between gap-2 text-xs text-graphite">
                <span class="flex items-center gap-1.5"><i class="size-2 rounded-full" :style="{ background: PLATFORMS[connById.get(p.connection_id)?.platform as Platform]?.color }" />{{ seriesLabel(connById.get(p.connection_id)!) }}{{ p.media_type ? ` · ${p.media_type}` : '' }}</span>
                <time :datetime="p.published_at">{{ fmtDay(p.published_at) }}</time>
              </div>
              <p v-if="p.image_url" class="mt-2 line-clamp-2 text-sm text-slate">{{ p.text || 'No caption' }}</p>
              <dl class="mt-auto grid grid-cols-3 gap-3 pt-4 text-xs">
                <div><dt class="truncate text-graphite">Engagements</dt><dd class="num text-base font-semibold text-slate">{{ fmt(p.engagements, true) }}</dd></div>
                <div><dt class="truncate text-graphite">Impressions</dt><dd class="num text-base font-semibold text-slate">{{ fmt(p.impressions, true) }}</dd></div>
                <div><dt class="truncate text-graphite">Reach</dt><dd class="num text-base font-semibold text-slate">{{ fmt(p.reach, true) }}</dd></div>
              </dl>
              <a v-if="p.permalink" :href="p.permalink" target="_blank" rel="noopener" class="mt-3 inline-flex items-center gap-1 text-xs font-medium text-fern-deep hover:underline">
                View post <ExternalLink class="size-3" />
              </a>
            </div>
          </li>
        </ol>
      </section>
    </template>
  </div>
</template>
