import type { Page, PSM } from 'tesseract.js'
import { parseCount, parseScreenshot } from './parse'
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
      let label: OcrWord | undefined
      for (const [n, [image, mode]] of passes.entries()) {
        // Two passes that agree are trusted; the third only runs when they don't.
        if (n === 2 && same(readings[0], readings[1])) break
        report = (p) => onProgress((n + p) / passes.length)
        await worker.setParameters({ tessedit_pageseg_mode: mode })
        const { data } = await worker.recognize(images[image], {}, { blocks: true })
        const words = wordsOf(data)
        label ??= words.find((w) => /^minutes?$/i.test(w.text))
        readings.push(parseScreenshot(words))
      }
      const reading = readings.reduce(mergeReadings)
      // "minutes" read but not its number: huge bold digits ("1,161") are Tesseract's blind spot.
      // Read just the area above the label, shrunk to text size, as digits only.
      if (label && (!reading.minutes || (reading.score?.minutes ?? 100) < 70)) {
        report = () => {}
        const found = await readNumberAbove(label, images.gray, PSM.SINGLE_LINE)
        // Replacing a number already read only fixes a misread digit, never changes its length.
        if (found && (!reading.minutes || String(found.n).length === String(reading.minutes).length)) {
          reading.minutes = found.n
          reading.score = { ...(reading.score ?? { artists: 0, songs: 0 }), minutes: found.conf }
        }
        await worker.setParameters({ tessedit_char_whitelist: '' })
      }
      onProgress(1)
      return reading

      async function readNumberAbove(w: OcrWord, image: HTMLCanvasElement, mode: PSM) {
        // The box can be much taller than the word; its letter height is the steadier size.
        const lh = w.size ?? (w.y1 - w.y0) * 0.6
        const labelTop = w.y1 - 1.4 * lh
        const cx = (w.x0 + w.x1) / 2
        const half = 1.6 * (w.x1 - w.x0)
        const left = Math.max(0, Math.round(cx - half))
        const top = Math.max(0, Math.round(labelTop - 4 * lh))
        const width = Math.min(image.width, Math.round(cx + half)) - left
        const height = Math.round(labelTop + 0.2 * lh) - top
        if (width < 8 || height < 8) return null
        // The label's height becomes ~24px, so digits twice its size end up a normal text size.
        const k = Math.min(1, 24 / lh)
        const crop = canvas(Math.round(width * k) + 40, Math.round(height * k) + 40)
        const c = crop.getContext('2d')!
        c.fillStyle = '#fff'
        c.fillRect(0, 0, crop.width, crop.height)
        c.imageSmoothingQuality = 'high'
        c.drawImage(image, left, top, width, height, 20, 20, width * k, height * k)
        await worker.setParameters({ tessedit_pageseg_mode: mode, tessedit_char_whitelist: '0123456789,.' })
        const { data } = await worker.recognize(crop)
        // The number-shaped piece ("1,161"), not stray marks around it read as digits ("5 1,161").
        const pieces = data.text.split(/\s+/).filter((t) => /^\d{1,3}(,\d{3})+$|^\d+$/.test(t))
        const text = pieces.sort((a, b) => Number(/,/.test(b)) - Number(/,/.test(a)) || b.length - a.length)[0] ?? ''
        const n = text ? parseCount(text) : null
        return n && n >= 10 ? { n, conf: data.confidence || 70 } : null
      }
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

  const bg = blurred(lum, w, h, 30)

  // Local contrast: the background sits near zero and the text is the longer tail.
  // Light text on dark is flipped, so the text always ends up black on white.
  const hp = new Float32Array(w * h)
  const hist = new Uint32Array(512)
  for (let p = 0; p < hp.length; p++) {
    hp[p] = lum[p] - bg[p]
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

/**
 * A heavy blur, the background under the text: the average of each cell×cell block,
 * stretched back smoothly. Done in plain arithmetic, not by scaling canvases, so every
 * device (GPU or not) gets exactly the same image and therefore the same reading.
 */
function blurred(src: Float32Array, w: number, h: number, cell: number): Float32Array {
  const gw = Math.ceil(w / cell)
  const gh = Math.ceil(h / cell)
  const sum = new Float64Array(gw * gh)
  const count = new Uint32Array(gw * gh)
  for (let y = 0; y < h; y++) {
    const row = Math.floor(y / cell) * gw
    for (let x = 0; x < w; x++) {
      const k = row + Math.floor(x / cell)
      sum[k] += src[y * w + x]
      count[k]++
    }
  }
  const avg = new Float32Array(gw * gh)
  for (let k = 0; k < avg.length; k++) avg[k] = sum[k] / count[k]
  const out = new Float32Array(w * h)
  for (let y = 0; y < h; y++) {
    const gy = Math.min(gh - 1, Math.max(0, (y + 0.5) / cell - 0.5))
    const y0 = Math.floor(gy)
    const y1 = Math.min(gh - 1, y0 + 1)
    const ty = gy - y0
    for (let x = 0; x < w; x++) {
      const gx = Math.min(gw - 1, Math.max(0, (x + 0.5) / cell - 0.5))
      const x0 = Math.floor(gx)
      const x1 = Math.min(gw - 1, x0 + 1)
      const tx = gx - x0
      const top = avg[y0 * gw + x0] * (1 - tx) + avg[y0 * gw + x1] * tx
      const bottom = avg[y1 * gw + x0] * (1 - tx) + avg[y1 * gw + x1] * tx
      out[y * w + x] = top * (1 - ty) + bottom * ty
    }
  }
  return out
}

function percentile(hist: Uint32Array, count: number): number {
  let seen = 0
  for (let i = 0; i < hist.length; i++) {
    seen += hist[i]
    if (seen >= count) return i
  }
  return hist.length - 1
}
