import type { Page } from 'tesseract.js'
import { parseScreenshot } from './parse'
import { capHeight, mergePlatform, type OcrWord, type ScreenshotReading } from './types'

/**
 * Text recognition with Tesseract.js, entirely in the browser. The library is
 * loaded only when Quick Mode is used; its engine and English data (~5 MB)
 * come from the jsDelivr CDN the first time. Screenshots never leave the device.
 */

export interface Reader {
  read: (file: File, onProgress: (p: number) => void) => Promise<ScreenshotReading>
  close: () => Promise<void>
}

export class UnreadableImageError extends Error {}

export async function createReader(): Promise<Reader> {
  const { createWorker } = await import('tesseract.js')
  let report: (p: number) => void = () => {}
  const worker = await createWorker('eng', 1, {
    logger: (m) => {
      if (m.status === 'recognizing text') report(m.progress)
    },
  })

  return {
    async read(file, onProgress) {
      const variants = await prepare(file)
      let result: ScreenshotReading | null = null
      for (const [n, canvas] of variants.entries()) {
        report = (p) => onProgress((n + p) / variants.length)
        const { data } = await worker.recognize(canvas, {}, { blocks: true })
        const reading = parseScreenshot(wordsOf(data))
        result = result ? mergeReadings(result, reading) : reading
      }
      onProgress(1)
      return result!
    },
    close: async () => {
      await worker.terminate()
    },
  }
}

function wordsOf(page: Page): OcrWord[] {
  return (page.blocks ?? []).flatMap((b) =>
    b.paragraphs.flatMap((p) =>
      p.lines.flatMap((l) =>
        l.words.map((w) => ({ text: w.text, confidence: w.confidence, ...w.bbox, size: capHeight(w.symbols) })),
      ),
    ),
  )
}

export function mergeReadings(a: ScreenshotReading, b: ScreenshotReading): ScreenshotReading {
  return { ...mergePlatform(a, b), source: a.source ?? b.source, year: a.year ?? b.year }
}

/* ---------- Image preparation ---------- */

const canvas = (w: number, h: number) => {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return c
}

/**
 * Two versions of the screenshot, read one after the other:
 * 1. Background flattened: the image minus a heavy blur of itself. Recap cards
 *    put text on gradients, which defeat Tesseract's single global threshold;
 *    this keeps only local contrast (the letters), light-on-dark or dark-on-light.
 * 2. Plain grayscale, which reads some bold display text better.
 */
async function prepare(file: File): Promise<HTMLCanvasElement[]> {
  let bitmap: ImageBitmap
  try {
    bitmap = await createImageBitmap(file)
  } catch {
    throw new UnreadableImageError(`Couldn't open “${file.name}”. Try a PNG or JPEG screenshot.`)
  }
  // Small images read poorly; huge ones are slow for no gain.
  const scale = bitmap.width < 900 ? 2 : bitmap.width > 2000 ? 2000 / bitmap.width : 1
  const w = Math.round(bitmap.width * scale)
  const h = Math.round(bitmap.height * scale)

  const gray = canvas(w, h)
  const g = gray.getContext('2d', { willReadFrequently: true })!
  g.drawImage(bitmap, 0, 0, w, h)
  bitmap.close()
  const img = g.getImageData(0, 0, w, h)
  const lum = new Float32Array(w * h)
  for (let i = 0, p = 0; p < lum.length; i += 4, p++) {
    const v = 0.299 * img.data[i] + 0.587 * img.data[i + 1] + 0.114 * img.data[i + 2]
    lum[p] = v
    img.data[i] = img.data[i + 1] = img.data[i + 2] = v
  }
  g.putImageData(img, 0, 0)

  // Blur by shrinking twice and stretching back: fast and works in every browser.
  const s1 = canvas(Math.ceil(w / 6), Math.ceil(h / 6))
  s1.getContext('2d')!.drawImage(gray, 0, 0, s1.width, s1.height)
  const s2 = canvas(Math.ceil(w / 30), Math.ceil(h / 30))
  s2.getContext('2d')!.drawImage(s1, 0, 0, s2.width, s2.height)
  const blur = canvas(w, h)
  const b = blur.getContext('2d', { willReadFrequently: true })!
  b.imageSmoothingQuality = 'high'
  b.drawImage(s2, 0, 0, w, h)
  const bg = b.getImageData(0, 0, w, h).data

  // Local contrast, stretched so the 1st–99th percentiles span black to white.
  const hp = new Float32Array(w * h)
  const hist = new Uint32Array(512)
  for (let p = 0; p < hp.length; p++) {
    hp[p] = lum[p] - bg[p * 4]
    hist[Math.max(0, Math.min(511, Math.round(hp[p]) + 256))]++
  }
  const lo = percentile(hist, hp.length * 0.01) - 256
  const hi = percentile(hist, hp.length * 0.99) - 256
  const range = Math.max(1, hi - lo)
  const flat = canvas(w, h)
  const f = flat.getContext('2d')!
  const out = f.createImageData(w, h)
  for (let i = 0, p = 0; p < hp.length; i += 4, p++) {
    const v = Math.max(0, Math.min(255, ((hp[p] - lo) / range) * 255))
    out.data[i] = out.data[i + 1] = out.data[i + 2] = v
    out.data[i + 3] = 255
  }
  f.putImageData(out, 0, 0)

  return [flat, gray]
}

function percentile(hist: Uint32Array, count: number): number {
  let seen = 0
  for (let i = 0; i < hist.length; i++) {
    seen += hist[i]
    if (seen >= count) return i
  }
  return hist.length - 1
}
