/**
 * Loads one regular weight of a font so a picker can show its name in that font.
 * Rules go in their own <style> under a prefixed family name, so previews never
 * mix with the slide fonts the exporter embeds.
 */
export interface PreviewFont { family: string, source: string, weights?: number[] | null, slug?: string | null, files?: unknown }

const done = new Set<string>()
let el: HTMLStyleElement | null = null

export const previewFamily = (f: PreviewFont) => (f.source === 'system' ? f.family : `__p ${f.source} ${f.family}`)
export const previewStack = (f: PreviewFont) => `'${previewFamily(f)}', ui-sans-serif, system-ui, sans-serif`

function nearest400(weights: number[]) {
  return [...weights].sort((a, b) => Math.abs(a - 400) - Math.abs(b - 400))[0] ?? 400
}

export async function loadPreview(f: PreviewFont) {
  if (!import.meta.client || f.source === 'system') return
  const key = previewFamily(f)
  if (done.has(key)) return
  done.add(key)
  const fam = key.replaceAll('\'', '')
  const w = nearest400(f.weights?.length ? f.weights : [400])
  let css = ''
  try {
    if (f.source === 'fontsource') {
      const id = f.slug ?? fontsourceId(f.family)
      css = `@font-face{font-family:'${fam}';font-weight:400;font-display:swap;src:url(https://cdn.jsdelivr.net/fontsource/fonts/${id}@latest/latin-${w}-normal.woff2) format('woff2');}`
    }
    else if (f.source === 'fontshare') {
      const slug = f.slug ?? fontsourceId(f.family)
      const raw = await $fetch<string>('/api/fonts/fontshare-css', { query: { slug, weight: w }, responseType: 'text' })
      // Rename the family and weight so the rule only serves the preview.
      css = raw.replace(/font-family:\s*['"][^'"]*['"]/g, `font-family:'${fam}'`).replace(/font-weight:\s*\d+/g, 'font-weight:400')
    }
    else if (f.source === 'upload') {
      const files = (f.files ?? {}) as Record<string, string>
      const ws = Object.keys(files).map(Number)
      const url = ws.length ? publicUrl(files[String(nearest400(ws))]) : null
      if (url) css = `@font-face{font-family:'${fam}';font-weight:400;font-display:swap;src:url(${url});}`
    }
  }
  catch {
    return
  }
  if (!css) return
  if (!el) {
    el = document.createElement('style')
    el.id = 'font-previews'
    document.head.appendChild(el)
  }
  el.append(document.createTextNode(`${css}\n`))
}

const CATEGORY: Record<string, string> = {
  'sans-serif': 'Sans serif',
  'sans': 'Sans serif',
  'serif': 'Serif',
  'slab': 'Slab serif',
  'display': 'Display',
  'handwriting': 'Handwriting',
  'handwritten': 'Handwriting',
  'script': 'Script',
  'monospace': 'Monospace',
  'mono': 'Monospace',
}
export const categoryLabel = (c?: string | null) => (c ? CATEGORY[c] ?? c.charAt(0).toUpperCase() + c.slice(1) : '')
