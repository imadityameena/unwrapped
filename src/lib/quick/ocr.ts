import type { Page, PSM } from 'tesseract.js'
import { parseScreenshot } from './parse'
import { capHeight, hasContent, mergePlatform, type OcrWord, type ScreenshotReading } from './types'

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
  const { createWorker, PSM } = await import('tesseract.js')
  let report: (p: number) => void = () => {}
  const worker = await createWorker('eng', 1, {
    logger: (m) => {
      if (m.status === 'recognizing text') report(m.progress)
    },
  })

  /**
   * Each pass is one prepared image read with one page-layout mode. Tesseract.js defaults
   * to "one uniform block" (6), which drops oversized numbers ("14,179") on its own, so it is
   * paired with "one column of lines of any size" (4). Every pass rescues cards the others
   * miss; measured on a set of real-style recap cards, the three together read all of them.
   */
  const passes: [keyof Prepared, PSM][] = [
    ['flat', PSM.SINGLE_COLUMN],
    ['color', PSM.SINGLE_BLOCK],
    ['gray', PSM.SINGLE_COLUMN],
  ]

  return {
    async read(file, onProgress) {
      const images = await prepare(file)
      const readings: ScreenshotReading[] = []
      for (const [n, [image, mode]] of passes.entries()) {
        // Two passes that agree are trusted; the third only runs when they don't.
        if (n === 2 && same(readings[0], readings[1])) break
        report = (p) => onProgress((n + p) / passes.length)
        await worker.setParameters({ tessedit_pageseg_mode: mode })
        const { data } = await worker.recognize(images[image], {}, { blocks: true })
        readings.push(parseScreenshot(wordsOf(data)))
      }
      onProgress(1)
      return readings.reduce(mergeReadings)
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

const same = (a: ScreenshotReading, b: ScreenshotReading) =>
  hasContent(a) && JSON.stringify([a.artists, a.songs, a.minutes, a.genre]) === JSON.stringify([b.artists, b.songs, b.minutes, b.genre])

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
 * Three versions of the screenshot:
 * 1. Background flattened: the image minus a heavy blur of itself. Recap cards
 *    put text on gradients, which defeat Tesseract's single global threshold;
 *    this keeps only local contrast (the letters), turned dark-on-light.
 * 2. The original colors. Tesseract picks the color channel that separates text
 *    best (white on pink is low contrast in luminance but high in green).
 * 3. Plain grayscale, which reads thin serif display fonts best.
 */
interface Prepared {
  flat: HTMLCanvasElement
  color: HTMLCanvasElement
  gray: HTMLCanvasElement
}

async function prepare(file: File): Promise<Prepared> {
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

  const color = canvas(w, h)
  const c = color.getContext('2d', { willReadFrequently: true })!
  c.drawImage(bitmap, 0, 0, w, h)
  bitmap.close()
  const px = c.getImageData(0, 0, w, h).data
  const lum = new Float32Array(w * h)
  const gray = canvas(w, h)
  const g = gray.getContext('2d')!
  const img = g.createImageData(w, h)
  for (let i = 0, p = 0; p < lum.length; i += 4, p++) {
    const v = 0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2]
    lum[p] = v
    img.data[i] = img.data[i + 1] = img.data[i + 2] = v
    img.data[i + 3] = 255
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

  // Local contrast: the background sits near zero and the text is the longer tail.
  // Light text on dark is flipped, so the text always ends up black on white.
  const hp = new Float32Array(w * h)
  const hist = new Uint32Array(512)
  for (let p = 0; p < hp.length; p++) {
    hp[p] = lum[p] - bg[p * 4]
    hist[Math.max(0, Math.min(511, Math.round(hp[p]) + 256))]++
  }
  const lo = percentile(hist, hp.length * 0.005) - 256
  const hi = percentile(hist, hp.length * 0.995) - 256
  const lightText = hi > -lo
  // The floor keeps faint gradient banding from being stretched into texture.
  const gain = 255 / Math.max(48, lightText ? hi : -lo)
  const flat = canvas(w, h)
  const f = flat.getContext('2d')!
  const out = f.createImageData(w, h)
  for (let i = 0, p = 0; p < hp.length; i += 4, p++) {
    const v = Math.max(0, Math.min(255, 255 - (lightText ? hp[p] : -hp[p]) * gain))
    out.data[i] = out.data[i + 1] = out.data[i + 2] = v
    out.data[i + 3] = 255
  }
  f.putImageData(out, 0, 0)

  return { flat, color, gray }
}

function percentile(hist: Uint32Array, count: number): number {
  let seen = 0
  for (let i = 0; i < hist.length; i++) {
    seen += hist[i]
    if (seen >= count) return i
  }
  return hist.length - 1
}
