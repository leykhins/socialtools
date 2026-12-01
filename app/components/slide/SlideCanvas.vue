<script setup lang="ts">
import type { Background, BrandKit, Slide, SizeKey, Theme } from '~~/shared/slides'
import { SIZES, gradientCss, luminance, resolveColor } from '~~/shared/slides'
import type { AssetRow, FontRow } from '~/composables/useStudio'

/**
 * Renders one slide at its true export size (e.g. 1080 × 1350 px).
 * The builder scales it down with a CSS transform; the exporter captures it as is.
 */
const props = defineProps<{
  slide: Pick<Slide, 'template' | 'content' | 'style'>
  theme: Theme
  size: SizeKey
  kit: BrandKit | null
  assets: AssetRow[]
  fonts: FontRow[]
  index: number
  total: number
}>()

const { ensure, version } = useFontLoader()
watchEffect(() => {
  ensure(props.theme.headingFont, props.fonts)
  ensure(props.theme.bodyFont, props.fonts)
})

const dims = computed(() => SIZES[props.size])
// One "unit" scales type and spacing so every size keeps the same proportions.
const u = computed(() => Math.min(dims.value.w, dims.value.h * 0.85) / 1080)
const px = (n: number) => `${Math.round(n * u.value * 10) / 10}px`

const assetUrl = (id: string | null | undefined) => {
  const a = id ? props.assets.find(x => x.id === id) : null
  return a ? publicUrl(a.path) : null
}

const bg = computed<Background>(() => props.slide.style.background ?? props.theme.background)
const color = (v: string | undefined, fallback?: string) => resolveColor(v, props.kit, fallback)

const bgStyle = computed(() => {
  const b = bg.value
  if (b.kind === 'solid') return { background: color(b.color, '#ffffff') }
  if (b.kind === 'gradient') return { background: gradientCss(b.gradient, props.kit) }
  const url = assetUrl(b.assetId)
  return {
    backgroundColor: color(b.overlay, '#000000'),
    backgroundImage: url ? `url(${url})` : undefined,
    backgroundSize: 'cover',
    backgroundPosition: 'center',
  }
})

/** Approximate brightness of what sits behind the text, used to choose the logo variant. */
const isDarkBg = computed(() => {
  const b = bg.value
  if (b.kind === 'solid') return luminance(color(b.color, '#ffffff')) < 0.35
  if (b.kind === 'gradient') {
    const avg = b.gradient.stops.reduce((s, st) => s + luminance(color(st.color, '#ffffff')), 0) / Math.max(1, b.gradient.stops.length)
    return avg < 0.35
  }
  return b.overlayOpacity >= 0.35 ? luminance(color(b.overlay, '#000000')) < 0.35 : true
})

const textColor = computed(() => color(props.slide.style.textColor ?? props.theme.textColor, isDarkBg.value ? '#ffffff' : '#111111'))
const accent = computed(() => color(props.theme.accentColor, '#508858'))
const align = computed(() => props.slide.style.align ?? props.theme.align)

const logoUrl = computed(() => {
  if (!props.theme.showLogo || !props.kit) return null
  const preferred = isDarkBg.value ? props.kit.logo_light_id : props.kit.logo_dark_id
  return assetUrl(preferred ?? props.kit.logo_dark_id ?? props.kit.logo_light_id)
})

const headingFamily = computed(() => { void version.value; return fontStack(props.theme.headingFont.family) })
const bodyFamily = computed(() => fontStack(props.theme.bodyFont.family))

/** Shrinks type for long text so it stays inside the slide. */
function fit(base: number, text: string | undefined, comfortable: number) {
  const len = (text ?? '').length
  if (len <= comfortable) return px(base)
  return px(Math.max(base * 0.5, base * Math.sqrt(comfortable / len)))
}

const c = computed(() => props.slide.content)
const items = (list: string[] | undefined) => (list ?? []).filter(s => s.trim()).slice(0, 6)
const isCarousel = computed(() => props.total > 1)
const pageLabel = computed(() => `${String(props.index + 1).padStart(2, '0')} / ${String(props.total).padStart(2, '0')}`)
const imageUrl = computed(() => assetUrl(c.value.imageId))

const heading = computed(() => ({ fontFamily: headingFamily.value, fontWeight: props.theme.headingFont.weight, letterSpacing: '-0.02em', lineHeight: 1.04 }))
const body = computed(() => ({ fontFamily: bodyFamily.value, fontWeight: props.theme.bodyFont.weight, lineHeight: 1.4 }))
</script>

<template>
  <div
    class="relative flex flex-col overflow-hidden"
    :style="{ width: `${dims.w}px`, height: `${dims.h}px`, color: textColor, textAlign: align, ...bgStyle }"
  >
    <!-- Image backgrounds get a colour overlay so text stays readable. -->
    <div
      v-if="bg.kind === 'image'"
      class="absolute inset-0"
      :style="{ background: color(bg.overlay, '#000000'), opacity: bg.overlayOpacity }"
    />

    <!-- Full-bleed photo for the image template -->
    <div
      v-if="slide.template === 'image'"
      class="relative shrink-0"
      :style="{ height: '58%', background: imageUrl ? `center / cover no-repeat url(${imageUrl})` : 'rgba(127,127,127,0.18)' }"
    >
      <div v-if="!imageUrl" class="absolute inset-0 grid place-items-center" :style="{ ...body, fontSize: px(30), opacity: 0.6 }">
        Choose an image
      </div>
    </div>

    <div class="relative flex min-h-0 flex-1 flex-col" :style="{ padding: px(84) }">
      <!-- Header: logo and page number -->
      <div v-if="(logoUrl && slide.template !== 'image') || (theme.showPageNumbers && isCarousel)" class="flex shrink-0 items-start justify-between" :style="{ marginBottom: px(40) }">
        <img v-if="logoUrl && slide.template !== 'image'" :src="logoUrl" alt="" crossorigin="anonymous" :style="{ height: px(64), maxWidth: px(360), objectFit: 'contain', objectPosition: 'left' }">
        <span v-else />
        <span v-if="theme.showPageNumbers && isCarousel" class="tabular-nums" :style="{ ...body, fontSize: px(26), opacity: 0.6 }">{{ pageLabel }}</span>
      </div>

      <!-- Body by template -->
      <div
        class="flex min-h-0 flex-1 flex-col"
        :class="[
          ['cover', 'cta', 'stat', 'quote', 'statement'].includes(slide.template) ? 'justify-center' : 'justify-start',
          align === 'center' ? 'items-center' : 'items-start',
        ]"
      >
        <template v-if="slide.template === 'cover'">
          <p v-if="c.kicker" :style="{ ...body, fontSize: px(32), color: accent, fontWeight: 600, marginBottom: px(28) }">{{ c.kicker }}</p>
          <h2 :style="{ ...heading, fontSize: fit(118, c.title, 40), maxWidth: '100%' }">{{ c.title }}</h2>
          <p v-if="c.subtitle" :style="{ ...body, fontSize: px(40), opacity: 0.8, marginTop: px(36), maxWidth: px(820) }">{{ c.subtitle }}</p>
        </template>

        <template v-else-if="slide.template === 'statement'">
          <h2 :style="{ ...heading, fontSize: fit(92, c.title, 60) }">{{ c.title }}</h2>
          <div :style="{ width: px(96), height: px(8), background: accent, margin: `${px(48)} 0` }" />
          <p v-if="c.body" :style="{ ...body, fontSize: fit(40, c.body, 160), opacity: 0.85, maxWidth: px(860) }">{{ c.body }}</p>
        </template>

        <template v-else-if="slide.template === 'list'">
          <h2 :style="{ ...heading, fontSize: fit(78, c.title, 40), marginBottom: px(56) }">{{ c.title }}</h2>
          <ol class="flex flex-col" :style="{ gap: px(34), textAlign: 'left' }">
            <li v-for="(item, i) in items(c.items)" :key="i" class="flex items-baseline" :style="{ gap: px(28) }">
              <span class="tabular-nums" :style="{ ...heading, fontSize: px(44), color: accent, minWidth: px(56) }">{{ i + 1 }}</span>
              <span :style="{ ...body, fontSize: fit(44, item, 50) }">{{ item }}</span>
            </li>
          </ol>
        </template>

        <template v-else-if="slide.template === 'quote'">
          <span aria-hidden="true" :style="{ ...heading, fontSize: px(220), lineHeight: 0.7, color: accent, height: px(110) }">“</span>
          <blockquote :style="{ ...heading, fontWeight: Math.min(theme.headingFont.weight, 600), fontSize: fit(66, c.quote, 110), lineHeight: 1.18 }">{{ c.quote }}</blockquote>
          <p v-if="c.author" :style="{ ...body, fontSize: px(34), fontWeight: 600, marginTop: px(56) }">{{ c.author }}</p>
          <p v-if="c.role" :style="{ ...body, fontSize: px(30), opacity: 0.7 }">{{ c.role }}</p>
        </template>

        <template v-else-if="slide.template === 'stat'">
          <p class="tabular-nums" :style="{ ...heading, fontSize: fit(260, c.stat, 5), color: accent, lineHeight: 0.95 }">{{ c.stat }}</p>
          <p v-if="c.label" :style="{ ...heading, fontSize: px(64), marginTop: px(24) }">{{ c.label }}</p>
          <p v-if="c.body" :style="{ ...body, fontSize: fit(38, c.body, 140), opacity: 0.8, marginTop: px(40), maxWidth: px(820) }">{{ c.body }}</p>
        </template>

        <template v-else-if="slide.template === 'image'">
          <h2 :style="{ ...heading, fontSize: fit(64, c.title, 40) }">{{ c.title }}</h2>
          <p v-if="c.body" :style="{ ...body, fontSize: fit(34, c.body, 120), opacity: 0.8, marginTop: px(20) }">{{ c.body }}</p>
        </template>

        <template v-else-if="slide.template === 'comparison'">
          <h2 :style="{ ...heading, fontSize: fit(72, c.title, 40), marginBottom: px(56) }">{{ c.title }}</h2>
          <div class="grid w-full grid-cols-2" :style="{ gap: px(32), textAlign: 'left' }">
            <div v-for="side in [{ label: c.leftLabel, list: c.leftItems, strong: true }, { label: c.rightLabel, list: c.rightItems, strong: false }]" :key="String(side.strong)"
                 :style="{ padding: px(40), borderRadius: px(20), background: side.strong ? accent : 'rgba(127,127,127,0.14)', color: side.strong ? (luminance(accent) < 0.4 ? '#ffffff' : '#111111') : undefined }">
              <p :style="{ ...heading, fontSize: px(44), marginBottom: px(28) }">{{ side.label }}</p>
              <ul class="flex flex-col" :style="{ gap: px(18) }">
                <li v-for="(item, i) in items(side.list)" :key="i" :style="{ ...body, fontSize: fit(34, item, 28) }">{{ item }}</li>
              </ul>
            </div>
          </div>
        </template>

        <template v-else-if="slide.template === 'cta'">
          <h2 :style="{ ...heading, fontSize: fit(100, c.title, 36) }">{{ c.title }}</h2>
          <p v-if="c.body" :style="{ ...body, fontSize: fit(40, c.body, 120), opacity: 0.85, marginTop: px(36), maxWidth: px(840) }">{{ c.body }}</p>
          <span v-if="c.button" :style="{ ...body, fontWeight: 600, fontSize: px(36), marginTop: px(64), padding: `${px(26)} ${px(52)}`, borderRadius: px(999), background: accent, color: luminance(accent) < 0.4 ? '#ffffff' : '#111111' }">{{ c.button }}</span>
        </template>
      </div>

      <!-- Footer: handle and swipe cue -->
      <div v-if="(theme.showHandle && (kit?.handle || kit?.website)) || (theme.showSwipeCue && isCarousel && index === 0)" class="flex shrink-0 items-end justify-between" :style="{ marginTop: px(40), ...body, fontSize: px(28) }">
        <span :style="{ opacity: 0.75 }">{{ theme.showHandle ? (kit?.handle || kit?.website) : '' }}</span>
        <span v-if="theme.showSwipeCue && isCarousel && index === 0" class="flex items-center" :style="{ gap: px(14), fontWeight: 600 }">
          Swipe
          <svg :width="px(44)" :height="px(20)" viewBox="0 0 44 20" fill="none" :stroke="accent" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M2 10h38M32 2l8 8-8 8" /></svg>
        </span>
      </div>
    </div>
  </div>
</template>
