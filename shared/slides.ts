// The slide model shared by the builder, the renderer and the server.

export const SIZES = {
  portrait: { w: 1080, h: 1350, label: 'Portrait', hint: '1080 × 1350 · Instagram, LinkedIn' },
  square: { w: 1080, h: 1080, label: 'Square', hint: '1080 × 1080 · feed' },
  story: { w: 1080, h: 1920, label: 'Story', hint: '1080 × 1920 · stories, reels covers' },
  landscape: { w: 1200, h: 627, label: 'Landscape', hint: '1200 × 627 · LinkedIn, Facebook link posts' },
} as const
export type SizeKey = keyof typeof SIZES

/**
 * A colour value is either a hex string ("#1d2420") or a brand reference ("brand:<colorId>").
 * Brand references resolve at render time, so a post follows the client's brand kit when it changes.
 */
export type ColorValue = string

export interface GradientStop { color: ColorValue, at: number }
export interface Gradient {
  kind: 'linear' | 'radial'
  angle: number
  stops: GradientStop[]
}

export type Background =
  | { kind: 'solid', color: ColorValue }
  | { kind: 'gradient', gradient: Gradient, gradientId?: string }
  | { kind: 'image', assetId: string | null, overlay: ColorValue, overlayOpacity: number }

export interface FontChoice {
  family: string
  source: 'fontsource' | 'fontshare' | 'upload' | 'system'
  weight: number
}

export interface Theme {
  background: Background
  textColor: ColorValue
  accentColor: ColorValue
  headingFont: FontChoice
  bodyFont: FontChoice
  align: 'left' | 'center'
  showLogo: boolean
  showHandle: boolean
  showPageNumbers: boolean
  /** Shows a "Swipe" cue on the first slide of a carousel. */
  showSwipeCue: boolean
}

export interface SlideStyle {
  /** Overrides the post background for this slide only. */
  background?: Background
  textColor?: ColorValue
  align?: 'left' | 'center'
}

export interface SlideContent {
  kicker?: string
  title?: string
  subtitle?: string
  body?: string
  items?: string[]
  quote?: string
  author?: string
  role?: string
  stat?: string
  label?: string
  imageId?: string | null
  leftLabel?: string
  leftItems?: string[]
  rightLabel?: string
  rightItems?: string[]
  button?: string
}

export interface Slide {
  id: string
  position: number
  template: TemplateKey
  content: SlideContent
  style: SlideStyle
}

export type TemplateKey = 'cover' | 'statement' | 'list' | 'quote' | 'stat' | 'image' | 'comparison' | 'cta'

type FieldKind = 'text' | 'textarea' | 'list' | 'image'
export interface TemplateField { key: keyof SlideContent, label: string, kind: FieldKind, placeholder?: string }

export const TEMPLATES: Record<TemplateKey, { label: string, description: string, fields: TemplateField[], sample: SlideContent }> = {
  cover: {
    label: 'Cover',
    description: 'Big title that opens the carousel',
    fields: [
      { key: 'kicker', label: 'Small line above', kind: 'text', placeholder: 'Guide' },
      { key: 'title', label: 'Title', kind: 'textarea' },
      { key: 'subtitle', label: 'Subtitle', kind: 'textarea' },
    ],
    sample: { kicker: 'Field notes', title: 'Five things we learned building in winter', subtitle: 'What we would do again, and what we would not.' },
  },
  statement: {
    label: 'Statement',
    description: 'One idea with a short explanation',
    fields: [
      { key: 'title', label: 'Headline', kind: 'textarea' },
      { key: 'body', label: 'Body', kind: 'textarea' },
    ],
    sample: { title: 'Plan the pour around the forecast, not the schedule.', body: 'A two-day slip costs less than heating and re-testing a slab that froze overnight.' },
  },
  list: {
    label: 'List',
    description: 'Headline with up to six points',
    fields: [
      { key: 'title', label: 'Headline', kind: 'textarea' },
      { key: 'items', label: 'Points', kind: 'list' },
    ],
    sample: { title: 'Before you sign off', items: ['Walk the site with the client', 'Photograph every deficiency', 'Agree dates in writing'] },
  },
  quote: {
    label: 'Quote',
    description: 'A testimonial or pull quote',
    fields: [
      { key: 'quote', label: 'Quote', kind: 'textarea' },
      { key: 'author', label: 'Name', kind: 'text' },
      { key: 'role', label: 'Role or company', kind: 'text' },
    ],
    sample: { quote: 'They told us about problems before we found them. That is why we hired them again.', author: 'Jordan Lee', role: 'Facilities Director' },
  },
  stat: {
    label: 'Stat',
    description: 'One number that makes the point',
    fields: [
      { key: 'stat', label: 'Number', kind: 'text', placeholder: '42%' },
      { key: 'label', label: 'What it measures', kind: 'text' },
      { key: 'body', label: 'Context', kind: 'textarea' },
    ],
    sample: { stat: '38 days', label: 'saved on the schedule', body: 'By sequencing trades floor by floor instead of building-wide.' },
  },
  image: {
    label: 'Image',
    description: 'A photo with a caption',
    fields: [
      { key: 'imageId', label: 'Image', kind: 'image' },
      { key: 'title', label: 'Caption headline', kind: 'textarea' },
      { key: 'body', label: 'Caption', kind: 'textarea' },
    ],
    sample: { imageId: null, title: 'Level 3, week 12', body: 'Mechanical rough-in complete, two weeks early.' },
  },
  comparison: {
    label: 'Comparison',
    description: 'Two columns side by side',
    fields: [
      { key: 'title', label: 'Headline', kind: 'textarea' },
      { key: 'leftLabel', label: 'Left label', kind: 'text' },
      { key: 'leftItems', label: 'Left points', kind: 'list' },
      { key: 'rightLabel', label: 'Right label', kind: 'text' },
      { key: 'rightItems', label: 'Right points', kind: 'list' },
    ],
    sample: { title: 'Design-build or design-bid-build?', leftLabel: 'Design-build', leftItems: ['One contract', 'Faster start', 'Shared risk'], rightLabel: 'Bid-build', rightItems: ['Two contracts', 'Price set early', 'Owner holds design risk'] },
  },
  cta: {
    label: 'Call to action',
    description: 'Closing slide that tells people what to do',
    fields: [
      { key: 'title', label: 'Headline', kind: 'textarea' },
      { key: 'body', label: 'Body', kind: 'textarea' },
      { key: 'button', label: 'Button text', kind: 'text' },
    ],
    sample: { title: 'Planning a build next year?', body: 'Book a pre-construction review and get a budget you can trust.', button: 'Book a review' },
  },
}

export interface BrandColor { id: string, name: string, hex: string, role: 'primary' | 'secondary' | 'accent' | 'neutral' | 'text' }
export interface BrandGradient extends Gradient { id: string, name: string }

export interface BrandKit {
  client_id: string
  colors: BrandColor[]
  gradients: BrandGradient[]
  heading_font: FontChoice
  body_font: FontChoice
  logo_light_id: string | null
  logo_dark_id: string | null
  handle: string | null
  website: string | null
  cta_text: string | null
  /** How the brand sounds, used by AI generation. */
  voice: string | null
  /** Who the posts are for, used by AI generation. */
  audience: string | null
}

export const FALLBACK_COLORS = { background: '#ffffff', text: '#111111', accent: '#508858' }

export function resolveColor(value: ColorValue | undefined, kit: Pick<BrandKit, 'colors'> | null, fallback = '#111111'): string {
  if (!value) return fallback
  if (value.startsWith('brand:')) {
    const id = value.slice(6)
    return kit?.colors.find(c => c.id === id)?.hex ?? fallback
  }
  return value
}

export function gradientCss(g: Gradient, kit: Pick<BrandKit, 'colors'> | null): string {
  const stops = [...g.stops].sort((a, b) => a.at - b.at).map(s => `${resolveColor(s.color, kit)} ${s.at}%`).join(', ')
  return g.kind === 'radial'
    ? `radial-gradient(circle at 30% 20%, ${stops})`
    : `linear-gradient(${g.angle}deg, ${stops})`
}

/** Relative luminance, used to pick readable text and logo variants. */
export function luminance(hex: string): number {
  const h = hex.replace('#', '')
  const full = h.length === 3 ? h.split('').map(c => c + c).join('') : h.slice(0, 6)
  const [r, g, b] = [0, 2, 4].map((i) => {
    const c = Number.parseInt(full.slice(i, i + 2), 16) / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!
}

export function contrastRatio(a: string, b: string): number {
  const [l1, l2] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (l1! + 0.05) / (l2! + 0.05)
}

/** A starting theme built from a client's brand kit. */
export function themeFromBrand(kit: BrandKit | null): Theme {
  const primary = kit?.colors.find(c => c.role === 'primary')
  const accent = kit?.colors.find(c => c.role === 'accent') ?? kit?.colors.find(c => c.role === 'secondary')
  const text = kit?.colors.find(c => c.role === 'text')
  const bg = primary ? `brand:${primary.id}` : FALLBACK_COLORS.background
  const bgHex = resolveColor(bg, kit, FALLBACK_COLORS.background)
  const textValue = text && contrastRatio(text.hex, bgHex) >= 4.5
    ? `brand:${text.id}`
    : (luminance(bgHex) > 0.4 ? '#111111' : '#ffffff')
  return {
    background: { kind: 'solid', color: bg },
    textColor: textValue,
    accentColor: accent ? `brand:${accent.id}` : FALLBACK_COLORS.accent,
    headingFont: kit?.heading_font ?? { family: 'Inter', source: 'fontsource', weight: 700 },
    bodyFont: kit?.body_font ?? { family: 'Inter', source: 'fontsource', weight: 400 },
    align: 'left',
    showLogo: true,
    showHandle: true,
    showPageNumbers: true,
    showSwipeCue: true,
  }
}

export function newSlide(template: TemplateKey, position: number): Omit<Slide, 'id'> {
  return { template, position, content: structuredClone(TEMPLATES[template].sample), style: {} }
}

type GeneratedSlide = { template: TemplateKey } & { [K in keyof SlideContent]?: SlideContent[K] | null }

/** Turns AI output into slide rows, dropping empty fields. */
export function slidesFromGenerated(slides: GeneratedSlide[]): Omit<Slide, 'id'>[] {
  return slides.map((g, position) => {
    const content: SlideContent = {}
    for (const [k, v] of Object.entries(g)) {
      if (k === 'template' || v === null || v === undefined) continue
      if (Array.isArray(v) && !v.length) continue
      ;(content as Record<string, unknown>)[k] = v
    }
    const template = (g.template in TEMPLATES ? g.template : 'statement') as TemplateKey
    if (template === 'image' && !('imageId' in content)) content.imageId = null
    return { template, position, content, style: {} }
  })
}
