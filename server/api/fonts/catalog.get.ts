// Searchable font catalogue from Fontsource (Google Fonts and other open-source fonts) and Fontshare.
// Both lists are fetched once per server process and filtered here.

interface CatalogFont { id: string, family: string, category: string, weights: number[], source: 'fontsource' | 'fontshare' }

let fontsource: CatalogFont[] | null = null
let fontshare: CatalogFont[] | null = null

async function loadFontsource() {
  if (fontsource) return fontsource
  const rows = await $fetch<{ id: string, family: string, category: string, weights: number[], subsets: string[], styles: string[] }[]>('https://api.fontsource.org/v1/fonts')
  fontsource = rows
    .filter(r => r.subsets.includes('latin') && r.styles.includes('normal'))
    .map(r => ({ id: r.id, family: r.family, category: r.category, weights: r.weights, source: 'fontsource' as const }))
  return fontsource
}

async function loadFontshare() {
  if (fontshare) return fontshare
  const out: CatalogFont[] = []
  let offset = 0
  for (let page = 0; page < 5; page++) {
    const res = await $fetch<{ fonts: { slug: string, name: string, category: string, styles: { weight: { weight: number }, is_italic: boolean }[] }[], has_more: boolean }>(
      `https://api.fontshare.com/v2/fonts?limit=100&offset=${offset}`,
    )
    for (const f of res.fonts) {
      const weights = [...new Set(f.styles.filter(s => !s.is_italic).map(s => s.weight.weight))].sort((a, b) => a - b)
      if (weights.length) out.push({ id: f.slug, family: f.name, category: f.category.toLowerCase(), weights, source: 'fontshare' })
    }
    if (!res.has_more) break
    offset += 100
  }
  fontshare = out
  return fontshare
}

export default defineEventHandler(async (event) => {
  const { q = '', source = 'all', category = '' } = getQuery(event) as Record<string, string>
  const lists = await Promise.all([
    source === 'fontshare' ? [] : loadFontsource().catch(() => []),
    source === 'fontsource' ? [] : loadFontshare().catch(() => []),
  ])
  const needle = q.trim().toLowerCase()
  const all = [...lists[1], ...lists[0]]
  const hits = all.filter(f => (!needle || f.family.toLowerCase().includes(needle)) && (!category || f.category.includes(category)))
  // Exact and prefix matches first.
  hits.sort((a, b) => {
    const score = (f: CatalogFont) => f.family.toLowerCase() === needle ? 0 : f.family.toLowerCase().startsWith(needle) ? 1 : 2
    return score(a) - score(b)
  })
  return hits.slice(0, 40)
})
