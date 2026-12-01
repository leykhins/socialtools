import type { FontChoice } from '~~/shared/slides'
import type { FontRow } from './useStudio'

/**
 * Loads slide fonts by writing @font-face rules into one same-origin <style> element.
 * Same-origin rules matter: the PNG exporter reads them to embed the fonts in the capture.
 */
const loaded = new Set<string>()
const pending = new Map<string, Promise<void>>()
let styleEl: HTMLStyleElement | null = null

function sheet() {
  if (!styleEl) {
    styleEl = document.createElement('style')
    styleEl.id = 'slide-fonts'
    document.head.appendChild(styleEl)
  }
  return styleEl
}

export const fontStack = (family: string) => `'${family}', ui-sans-serif, system-ui, sans-serif`

export function fontsourceId(family: string) {
  return family.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
}

async function cssFor(font: FontChoice, uploads: FontRow[]): Promise<string> {
  const w = font.weight
  if (font.source === 'fontsource') {
    const id = fontsourceId(font.family)
    const base = `https://cdn.jsdelivr.net/fontsource/fonts/${id}@latest`
    return `@font-face{font-family:'${font.family}';font-style:normal;font-weight:${w};font-display:block;src:url(${base}/latin-${w}-normal.woff2) format('woff2');unicode-range:U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD;}
@font-face{font-family:'${font.family}';font-style:normal;font-weight:${w};font-display:block;src:url(${base}/latin-ext-${w}-normal.woff2) format('woff2');unicode-range:U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF;}`
  }
  if (font.source === 'fontshare') {
    const row = uploads.find(f => f.family === font.family && f.source === 'fontshare')
    const slug = row?.external_id ?? fontsourceId(font.family)
    return await $fetch<string>('/api/fonts/fontshare-css', { query: { slug, weight: w }, responseType: 'text' })
  }
  if (font.source === 'upload') {
    const row = uploads.find(f => f.family === font.family && f.source === 'upload')
    const files = (row?.files ?? {}) as Record<string, string>
    // Use the uploaded file for this weight, or the nearest one.
    const weights = Object.keys(files).map(Number).sort((a, b) => Math.abs(a - w) - Math.abs(b - w))
    const path = weights.length ? files[String(weights[0])] : null
    const url = publicUrl(path)
    if (!url) return ''
    return `@font-face{font-family:'${font.family}';font-weight:${w};font-display:block;src:url(${url});}`
  }
  return ''
}

export function useFontLoader() {
  const version = useState('font-version', () => 0)

  async function ensure(font: FontChoice | undefined | null, uploads: FontRow[] = []) {
    if (!import.meta.client || !font || font.source === 'system') return
    const key = `${font.source}:${font.family}:${font.weight}`
    if (loaded.has(key)) return
    if (!pending.has(key)) {
      pending.set(key, (async () => {
        try {
          const css = await cssFor(font, uploads)
          if (css) sheet().append(document.createTextNode(`${css}\n`))
          await document.fonts.load(`${font.weight} 48px '${font.family}'`)
          loaded.add(key)
          version.value++
        }
        catch (e) {
          console.warn(`Font ${key} failed to load`, e)
        }
        finally {
          pending.delete(key)
        }
      })())
    }
    await pending.get(key)
  }

  /** Waits for every font currently in flight; used before export. */
  async function settle() {
    await Promise.all([...pending.values()])
    await document.fonts.ready
  }

  return { ensure, settle, version }
}
