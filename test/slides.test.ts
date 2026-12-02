import { describe, expect, it } from 'vitest'
import { resolveColor, slidesFromGenerated, themeFromBrand } from '../shared/slides'

describe('slidesFromGenerated', () => {
  it('drops null and empty fields and numbers positions', () => {
    const out = slidesFromGenerated([
      { template: 'cover', kicker: 'New', title: 'Huila espresso', subtitle: null, items: null },
      { template: 'list', title: 'Why it works', items: ['Light roast', 'Stone fruit'], leftItems: [] },
      { template: 'image', title: 'On bar Monday', body: null },
    ])
    expect(out.map(s => s.position)).toEqual([0, 1, 2])
    expect(out[0]!.content).toEqual({ kicker: 'New', title: 'Huila espresso' })
    expect(out[1]!.content).toEqual({ title: 'Why it works', items: ['Light roast', 'Stone fruit'] })
    expect(out[2]!.content).toEqual({ title: 'On bar Monday', imageId: null })
  })

  it('falls back to statement for an unknown layout', () => {
    const out = slidesFromGenerated([{ template: 'banner' as never, title: 'x' }])
    expect(out[0]!.template).toBe('statement')
  })
})

describe('brand colours', () => {
  const kit = { colors: [{ id: 'p', name: 'Primary', hex: '#2B1D16', role: 'primary' as const }, { id: 't', name: 'Text', hex: '#1A1210', role: 'text' as const }] }
  it('resolves brand references and keeps hex values', () => {
    expect(resolveColor('brand:p', kit)).toBe('#2B1D16')
    expect(resolveColor('#ffffff', kit)).toBe('#ffffff')
    expect(resolveColor('brand:missing', kit, '#000000')).toBe('#000000')
  })
  it('picks readable text when the brand text colour clashes with the background', () => {
    const theme = themeFromBrand({ ...kit, client_id: 'c', gradients: [], heading_font: { family: 'Inter', source: 'fontsource', weight: 700 }, body_font: { family: 'Inter', source: 'fontsource', weight: 400 }, logo_dark_id: null, logo_light_id: null, handle: null, website: null, cta_text: null, voice: null, audience: null })
    expect(theme.textColor).toBe('#ffffff')
  })
})
