<script setup lang="ts">
import { Pipette } from '@lucide/vue'

/**
 * Custom colour picker: saturation/brightness area, hue slider, hex field,
 * eyedropper (where the browser supports it) and recently used colours.
 * Works with a plain '#rrggbb' v-model and updates live while dragging.
 */
const model = defineModel<string>({ required: true })

interface Hsv { h: number, s: number, v: number }

function hexToHsv(hex: string): Hsv | null {
  const m = /^#?([0-9a-f]{6}|[0-9a-f]{3})$/i.exec(hex.trim())
  if (!m) return null
  let h = m[1]!
  if (h.length === 3) h = [...h].map(c => c + c).join('')
  const r = Number.parseInt(h.slice(0, 2), 16) / 255
  const g = Number.parseInt(h.slice(2, 4), 16) / 255
  const b = Number.parseInt(h.slice(4, 6), 16) / 255
  const max = Math.max(r, g, b)
  const d = max - Math.min(r, g, b)
  let hue = 0
  if (d) {
    if (max === r) hue = ((g - b) / d) % 6
    else if (max === g) hue = (b - r) / d + 2
    else hue = (r - g) / d + 4
    hue = (hue * 60 + 360) % 360
  }
  return { h: hue, s: max ? d / max : 0, v: max }
}

function hsvToHex({ h, s, v }: Hsv) {
  const f = (n: number) => {
    const k = (n + h / 60) % 6
    return Math.round((v - v * s * Math.max(0, Math.min(k, 4 - k, 1))) * 255).toString(16).padStart(2, '0')
  }
  return `#${f(5)}${f(3)}${f(1)}`
}

const hsv = ref<Hsv>(hexToHsv(model.value) ?? { h: 0, s: 0, v: 1 })
const hexText = ref(model.value)

// Follow outside changes, but keep the hue when the colour is grey.
watch(model, (v) => {
  hexText.value = v
  if (v.toLowerCase() === hsvToHex(hsv.value)) return
  const next = hexToHsv(v)
  if (next) hsv.value = next.s === 0 || next.v === 0 ? { ...next, h: hsv.value.h } : next
})

function set(next: Partial<Hsv>) {
  hsv.value = { ...hsv.value, ...next }
  model.value = hsvToHex(hsv.value)
}

const clamp = (n: number) => Math.min(1, Math.max(0, n))
const area = ref<HTMLElement | null>(null)
function fromPointer(e: PointerEvent) {
  const r = area.value!.getBoundingClientRect()
  set({ s: clamp((e.clientX - r.left) / r.width), v: 1 - clamp((e.clientY - r.top) / r.height) })
}
function onDown(e: PointerEvent) {
  ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
  ;(e.currentTarget as HTMLElement).focus()
  fromPointer(e)
}
function onMove(e: PointerEvent) {
  if ((e.currentTarget as HTMLElement).hasPointerCapture(e.pointerId)) fromPointer(e)
}
function onKey(e: KeyboardEvent) {
  const step = e.shiftKey ? 0.1 : 0.01
  const moves: Record<string, Partial<Hsv>> = {
    ArrowLeft: { s: clamp(hsv.value.s - step) },
    ArrowRight: { s: clamp(hsv.value.s + step) },
    ArrowUp: { v: clamp(hsv.value.v + step) },
    ArrowDown: { v: clamp(hsv.value.v - step) },
  }
  const m = moves[e.key]
  if (!m) return
  e.preventDefault()
  set(m)
}

function commitHex() {
  const raw = hexText.value.trim()
  const next = hexToHsv(raw.startsWith('#') ? raw : `#${raw}`)
  if (!next) { hexText.value = model.value; return }
  hsv.value = next.s === 0 ? { ...next, h: hsv.value.h } : next
  model.value = hsvToHex(next)
  remember()
}

// Recently used colours, kept per browser.
const RECENT_KEY = 'st-recent-colours'
const recent = ref<string[]>([])
onMounted(() => {
  try { recent.value = JSON.parse(localStorage.getItem(RECENT_KEY) ?? '[]') }
  catch { recent.value = [] }
})
function remember() {
  const c = model.value.toLowerCase()
  recent.value = [c, ...recent.value.filter(x => x !== c)].slice(0, 8)
  try { localStorage.setItem(RECENT_KEY, JSON.stringify(recent.value)) }
  catch {}
}
function pickRecent(c: string) {
  model.value = c
}

const canDrop = ref(false)
onMounted(() => { canDrop.value = 'EyeDropper' in window })
async function eyedrop() {
  try {
    const res = await new (window as unknown as { EyeDropper: new () => { open: () => Promise<{ sRGBHex: string }> } }).EyeDropper().open()
    model.value = res.sRGBHex.toLowerCase()
    remember()
  }
  catch {}
}

const hueColor = computed(() => hsvToHex({ h: hsv.value.h, s: 1, v: 1 }))
</script>

<template>
  <div class="w-60 space-y-3">
    <div
      ref="area"
      class="relative h-40 cursor-crosshair touch-none rounded-md outline-none ring-offset-2 focus-visible:ring-2 focus-visible:ring-fern"
      :style="{ background: `linear-gradient(to top, #000, transparent), linear-gradient(to right, #fff, ${hueColor})` }"
      role="slider" tabindex="0" aria-label="Saturation and brightness"
      :aria-valuetext="`Saturation ${Math.round(hsv.s * 100)}%, brightness ${Math.round(hsv.v * 100)}%`"
      @pointerdown="onDown" @pointermove="onMove" @pointerup="remember" @keydown="onKey"
    >
      <span
        class="pointer-events-none absolute size-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-[0_0_0_1px_rgba(0,0,0,0.3),0_1px_3px_rgba(0,0,0,0.3)]"
        :style="{ left: `${hsv.s * 100}%`, top: `${(1 - hsv.v) * 100}%`, background: model }"
      />
    </div>

    <input
      type="range" min="0" max="359" step="1" class="hue h-3 w-full cursor-pointer appearance-none rounded-full"
      aria-label="Hue" :value="Math.round(hsv.h)"
      @input="set({ h: Number(($event.target as HTMLInputElement).value) })" @change="remember"
    >

    <div class="flex items-center gap-2">
      <span class="size-8 shrink-0 rounded-md ring-1 ring-black/10" :style="{ background: model }" />
      <div class="flex h-8 min-w-0 flex-1 items-center rounded-md border border-input bg-white px-2 focus-within:ring-2 focus-within:ring-fern/40">
        <span class="text-xs text-muted-foreground">#</span>
        <input
          :value="hexText.replace('#', '')" class="num w-full bg-transparent pl-1 text-sm uppercase outline-none" maxlength="7" aria-label="Hex value" spellcheck="false"
          @input="hexText = ($event.target as HTMLInputElement).value" @keydown.enter.prevent="commitHex" @blur="commitHex"
        >
      </div>
      <Button v-if="canDrop" variant="outline" size="icon" class="size-8 shrink-0" aria-label="Pick a colour from the screen" title="Pick from screen" @click="eyedrop">
        <Pipette class="size-4" />
      </Button>
    </div>

    <div v-if="recent.length" class="space-y-1.5">
      <p class="text-xs text-muted-foreground">Recent</p>
      <div class="flex flex-wrap gap-1.5">
        <button
          v-for="c in recent" :key="c" type="button" class="size-6 rounded-md ring-1 ring-black/10 transition hover:scale-110"
          :class="c === model.toLowerCase() ? 'ring-2 ring-fern ring-offset-1' : ''"
          :style="{ background: c }" :aria-label="`Use ${c}`" :title="c" @click="pickRecent(c)"
        />
      </div>
    </div>
  </div>
</template>

<style scoped>
.hue {
  background: linear-gradient(to right, #f00, #ff0, #0f0, #0ff, #00f, #f0f, #f00);
}
.hue::-webkit-slider-thumb {
  appearance: none;
  width: 16px;
  height: 16px;
  border-radius: 9999px;
  background: v-bind(hueColor);
  border: 2px solid #fff;
  box-shadow: 0 0 0 1px rgb(0 0 0 / 0.3), 0 1px 3px rgb(0 0 0 / 0.3);
}
.hue::-moz-range-thumb {
  width: 12px;
  height: 12px;
  border-radius: 9999px;
  background: v-bind(hueColor);
  border: 2px solid #fff;
  box-shadow: 0 0 0 1px rgb(0 0 0 / 0.3), 0 1px 3px rgb(0 0 0 / 0.3);
}
.hue:focus-visible {
  outline: 2px solid var(--fern);
  outline-offset: 2px;
}
</style>
