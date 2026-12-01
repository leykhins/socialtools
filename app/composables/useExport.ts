import { domToBlob } from 'modern-screenshot'
import type { SizeKey } from '~~/shared/slides'
import { SIZES } from '~~/shared/slides'

const safeName = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'post'

function download(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}

/**
 * Captures full-size slide elements (rendered off-screen at 1:1) as PNGs,
 * then downloads one PNG, a ZIP of all slides, or a PDF for LinkedIn document posts.
 */
export function useExport() {
  const { settle } = useFontLoader()

  async function capture(el: HTMLElement, size: SizeKey) {
    const { w, h } = SIZES[size]
    // Wait for fonts and every <img> inside the slide.
    await settle()
    await Promise.all([...el.querySelectorAll('img')].map(img => img.complete ? null : new Promise(r => { img.onload = img.onerror = r })))
    const blob = await domToBlob(el, { width: w, height: h, scale: 1, type: 'image/png', fetch: { requestInit: { mode: 'cors', cache: 'force-cache' } } })
    if (!blob) throw new Error('Capture returned nothing')
    return blob
  }

  async function png(el: HTMLElement, size: SizeKey, title: string, index: number) {
    download(await capture(el, size), `${safeName(title)}-${String(index + 1).padStart(2, '0')}.png`)
  }

  async function zip(els: HTMLElement[], size: SizeKey, title: string) {
    const { zipSync } = await import('fflate')
    const files: Record<string, Uint8Array> = {}
    for (const [i, el] of els.entries()) {
      const blob = await capture(el, size)
      files[`${safeName(title)}-${String(i + 1).padStart(2, '0')}.png`] = new Uint8Array(await blob.arrayBuffer())
    }
    // PNGs are already compressed; store them as is.
    const out = zipSync(files, { level: 0 })
    download(new Blob([out as BlobPart], { type: 'application/zip' }), `${safeName(title)}.zip`)
  }

  async function pdf(els: HTMLElement[], size: SizeKey, title: string) {
    const { PDFDocument } = await import('pdf-lib')
    const { w, h } = SIZES[size]
    const doc = await PDFDocument.create()
    doc.setTitle(title)
    for (const el of els) {
      const blob = await capture(el, size)
      const img = await doc.embedPng(await blob.arrayBuffer())
      const page = doc.addPage([w, h])
      page.drawImage(img, { x: 0, y: 0, width: w, height: h })
    }
    const bytes = await doc.save()
    download(new Blob([bytes as BlobPart], { type: 'application/pdf' }), `${safeName(title)}.pdf`)
  }

  return { png, zip, pdf }
}
