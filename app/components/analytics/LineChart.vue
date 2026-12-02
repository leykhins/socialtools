<script setup lang="ts">
/**
 * Daily line chart: one line per account, a recessive grid, a crosshair with a tooltip,
 * direct labels at the line ends (up to four lines), a legend for two or more, and a table view.
 */
export interface ChartSeries { id: string, label: string, color: string, values: (number | null)[] }

const props = withDefaults(defineProps<{
  series: ChartSeries[]
  days: string[]
  height?: number
  format?: (n: number) => string
  /** Start the y-axis at zero (counts). Off for totals like followers, where change matters. */
  zero?: boolean
  label: string
}>(), { height: 240, format: (n: number) => fmt(n, true), zero: true })

const box = ref<HTMLElement | null>(null)
const { width } = useElementSize(box)
const direct = computed(() => props.series.length <= 4)
const pad = computed(() => ({ top: 14, right: direct.value ? 96 : 12, bottom: 26, left: 48 }))
const innerW = computed(() => Math.max(10, width.value - pad.value.left - pad.value.right))
const innerH = computed(() => props.height - pad.value.top - pad.value.bottom)

function niceStep(range: number, count: number) {
  const raw = range / count
  const mag = 10 ** Math.floor(Math.log10(raw || 1))
  const norm = raw / mag
  return (norm <= 1 ? 1 : norm <= 2 ? 2 : norm <= 2.5 ? 2.5 : norm <= 5 ? 5 : 10) * mag
}

const scale = computed(() => {
  const vals = props.series.flatMap(s => s.values).filter((v): v is number => typeof v === 'number')
  let lo = vals.length ? Math.min(...vals) : 0
  let hi = vals.length ? Math.max(...vals) : 1
  if (props.zero) lo = Math.min(0, lo)
  if (hi === lo) { hi += 1; if (!props.zero) lo -= 1 }
  const step = niceStep(hi - lo, 4)
  lo = Math.floor(lo / step) * step
  hi = Math.ceil(hi / step) * step
  const ticks: number[] = []
  for (let t = lo; t <= hi + step / 2; t += step) ticks.push(Math.round(t * 1e6) / 1e6)
  return { lo, hi, ticks }
})

const x = (i: number) => pad.value.left + (props.days.length <= 1 ? innerW.value / 2 : (i / (props.days.length - 1)) * innerW.value)
const y = (v: number) => pad.value.top + innerH.value - ((v - scale.value.lo) / (scale.value.hi - scale.value.lo)) * innerH.value

/** SVG path that breaks where a day is missing. */
function path(values: (number | null)[]) {
  let d = ''
  let pen = false
  values.forEach((v, i) => {
    if (v === null) { pen = false; return }
    d += `${pen ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`
    pen = true
  })
  return d
}

const xTicks = computed(() => {
  const n = props.days.length
  if (!n) return []
  const want = Math.max(2, Math.min(6, Math.floor(innerW.value / 90)))
  const step = Math.max(1, Math.round((n - 1) / (want - 1)))
  const idx: number[] = []
  for (let i = 0; i < n; i += step) idx.push(i)
  if (n - 1 - idx[idx.length - 1]! < step / 2 && idx.length > 1) idx.pop()
  if (idx[idx.length - 1] !== n - 1) idx.push(n - 1)
  return idx
})

/** Line-end labels, nudged apart so they don't overlap. */
const endLabels = computed(() => {
  if (!direct.value) return []
  const items = props.series.map((s) => {
    let i = s.values.length - 1
    while (i >= 0 && s.values[i] === null) i--
    return i < 0 ? null : { id: s.id, label: s.label, y: y(s.values[i]!), x: x(i) }
  }).filter((v): v is NonNullable<typeof v> => !!v).sort((a, b) => a.y - b.y)
  for (let i = 1; i < items.length; i++) if (items[i]!.y - items[i - 1]!.y < 15) items[i]!.y = items[i - 1]!.y + 15
  return items
})

const hover = ref<number | null>(null)
function onMove(e: PointerEvent) {
  const rect = (e.currentTarget as SVGElement).getBoundingClientRect()
  const px = e.clientX - rect.left - pad.value.left
  const n = props.days.length
  hover.value = n <= 1 ? 0 : Math.max(0, Math.min(n - 1, Math.round((px / innerW.value) * (n - 1))))
}
const tip = computed(() => {
  if (hover.value === null) return null
  const i = hover.value
  const rows = props.series.map(s => ({ ...s, v: s.values[i] ?? null })).sort((a, b) => (b.v ?? -Infinity) - (a.v ?? -Infinity))
  const left = x(i)
  return { i, day: props.days[i]!, rows, left, flip: left > width.value * 0.6 }
})
const hasData = computed(() => props.series.some(s => s.values.some(v => v !== null)))
</script>

<template>
  <div>
    <div ref="box" class="relative" :style="{ height: `${height}px` }">
      <svg v-if="width" :width="width" :height="height" role="img" :aria-label="label" class="block touch-none select-none"
           @pointermove="onMove" @pointerleave="hover = null">
        <g>
          <line v-for="t in scale.ticks" :key="t" :x1="pad.left" :x2="pad.left + innerW" :y1="y(t)" :y2="y(t)" stroke="var(--border)" :stroke-opacity="t === scale.lo ? 1 : 0.6" />
          <text v-for="t in scale.ticks" :key="`l${t}`" :x="pad.left - 8" :y="y(t)" dy="0.32em" text-anchor="end" class="num fill-graphite text-[11px]">{{ format(t) }}</text>
          <text v-for="i in xTicks" :key="`d${i}`" :x="x(i)" :y="height - 6" :text-anchor="i === 0 ? 'start' : i === days.length - 1 ? 'end' : 'middle'" class="fill-graphite text-[11px]">{{ fmtDay(days[i]!) }}</text>
        </g>
        <g fill="none" stroke-width="2" stroke-linejoin="round" stroke-linecap="round">
          <path v-for="s in series" :key="s.id" :d="path(s.values)" :stroke="s.color" />
        </g>
        <g v-for="l in endLabels" :key="`e${l.id}`">
          <text :x="pad.left + innerW + 8" :y="l.y" dy="0.32em" class="fill-slate text-[12px] font-medium">{{ l.label.length > 13 ? `${l.label.slice(0, 12)}…` : l.label }}</text>
        </g>
        <g v-if="tip">
          <line :x1="tip.left" :x2="tip.left" :y1="pad.top" :y2="pad.top + innerH" stroke="var(--graphite)" stroke-opacity="0.5" />
          <template v-for="r in tip.rows" :key="`h${r.id}`">
            <circle v-if="r.v !== null" :cx="tip.left" :cy="y(r.v)" r="4.5" :fill="r.color" stroke="var(--sheet)" stroke-width="2" />
          </template>
        </g>
        <rect :x="pad.left" :y="0" :width="innerW" :height="height" fill="transparent" />
      </svg>
      <p v-if="width && !hasData" class="absolute inset-0 grid place-items-center text-sm text-muted-foreground">No numbers for this period yet.</p>
      <div v-if="tip" class="pointer-events-none absolute top-2 z-10 min-w-40 rounded-md border border-border bg-popover px-3 py-2 text-xs shadow-sm"
           :style="tip.flip ? { right: `${width - tip.left + 12}px` } : { left: `${tip.left + 12}px` }">
        <p class="mb-1.5 font-medium text-slate">{{ fmtDay(tip.day, { weekday: 'short', month: 'short', day: 'numeric' }) }}</p>
        <p v-for="r in tip.rows" :key="r.id" class="flex items-center justify-between gap-4 py-0.5">
          <span class="flex items-center gap-1.5 text-graphite"><i class="size-2 rounded-full" :style="{ background: r.color }" />{{ r.label }}</span>
          <span class="num font-medium text-slate">{{ r.v === null ? '–' : format(r.v) }}</span>
        </p>
      </div>
    </div>

    <div class="mt-3 flex flex-wrap items-center justify-between gap-3">
      <ul v-if="series.length >= 2" class="flex flex-wrap gap-x-5 gap-y-1 text-xs text-graphite">
        <li v-for="s in series" :key="s.id" class="flex items-center gap-1.5"><i class="h-0.5 w-3.5 rounded-full" :style="{ background: s.color }" />{{ s.label }}</li>
      </ul>
      <span v-else />
      <details class="text-xs text-graphite">
        <summary class="cursor-pointer select-none hover:text-slate">View as table</summary>
        <div class="mt-2 max-h-64 overflow-auto rounded-md border border-border">
          <table class="w-full text-left">
            <thead class="sticky top-0 bg-muted"><tr><th class="px-2.5 py-1.5 font-medium">Day</th><th v-for="s in series" :key="s.id" class="px-2.5 py-1.5 text-right font-medium">{{ s.label }}</th></tr></thead>
            <tbody>
              <tr v-for="(d, i) in days" :key="d" class="border-t border-border/60">
                <td class="px-2.5 py-1">{{ fmtDay(d) }}</td>
                <td v-for="s in series" :key="s.id" class="num px-2.5 py-1 text-right">{{ s.values[i] === null || s.values[i] === undefined ? '–' : format(s.values[i]!) }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </details>
    </div>
  </div>
</template>
