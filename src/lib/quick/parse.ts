import type { OcrWord, QuickSong, QuickSource, ScreenshotReading } from './types'

/**
 * Turns recognized words from a recap screenshot into artists, songs, minutes
 * and genre. Works from word positions, not plain text, because recap cards
 * put lists side by side and wrap long names:
 *
 *   Top Artists        Top Songs          ← two headers on one row: two columns
 *   1 Lunar Static     1 Neon Lullaby
 *   4 Kiri & the       4 Mirror Paper
 *     Comets           5 Slow Ghost       ← same size, no number: continuation
 *   #1 Chai at 2am
 *      Rhea Kapoor                        ← smaller text: the song's artist
 *
 * Nothing here is perfect, so the result is always shown for review.
 */

/** Words below this confidence are usually graphics read as letters. */
const MIN_CONFIDENCE = 35
const MAX_ITEMS = 5

interface Segment {
  text: string
  x0: number
  /** Typical word height, a stand-in for font size. */
  h: number
}

type Section = 'artists' | 'songs' | 'genre' | 'minutes'

/** Font-size stand-in for a word. Without tall letters, scale the box (x-height) up to roughly cap height. */
const sizeOf = (w: OcrWord) => w.size ?? (w.y1 - w.y0) * 1.3

const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b)
  return s.length ? s[Math.floor(s.length / 2)] : 0
}

/** Groups words into visual rows, then splits each row at wide gaps. */
export function toRows(words: OcrWord[]): Segment[][] {
  const kept = words.filter((w) => w.confidence >= MIN_CONFIDENCE && w.text.trim())
  const sorted = [...kept].sort((a, b) => a.y0 + a.y1 - (b.y0 + b.y1))
  const rows: { words: OcrWord[]; yc: number; h: number }[] = []
  for (const w of sorted) {
    const yc = (w.y0 + w.y1) / 2
    const h = w.y1 - w.y0
    const row = rows.slice(-3).find((r) => Math.abs(r.yc - yc) < 0.5 * Math.max(h, r.h))
    if (row) {
      row.words.push(w)
      row.yc = (row.yc * (row.words.length - 1) + yc) / row.words.length
    } else rows.push({ words: [w], yc, h })
  }

  return rows.map((row) => {
    const ws = row.words.sort((a, b) => a.x0 - b.x0)
    const h = median(ws.map(sizeOf))
    const segs: { words: OcrWord[] }[] = []
    for (const w of ws) {
      const last = segs.at(-1)
      const prev = last?.words.at(-1)
      if (last && prev && w.x0 - prev.x1 <= 1.5 * h) last.words.push(w)
      else segs.push({ words: [w] })
    }
    const out = segs.map((s) => ({ text: s.words.map((w) => w.text).join(' '), x0: s.words[0].x0, h: median(s.words.map(sizeOf)) }))
    // A rank set apart from its name ("1     Rhea Kapoor") belongs with the next segment.
    for (let i = out.length - 2; i >= 0; i--) {
      if (/^#?\d{1,2}[.)]?$/.test(out[i].text)) {
        out[i] = { ...out[i], text: `${out[i].text} ${out[i + 1].text}`, h: out[i + 1].h }
        out.splice(i + 1, 1)
      }
    }
    return out
  })
}

const normalize = (t: string) =>
  t
    .toLowerCase()
    .replace(/[^a-z0-9&]+/g, ' ')
    .trim()

function headerOf(text: string): { section: Section; rest: string } | null {
  if (RANKED.test(text)) return null
  const t = normalize(text)
  const m = t.match(/\btop (artists?|songs?|tracks?|genres?)\b/)
  if (m) {
    const section: Section = m[1].startsWith('artist') ? 'artists' : m[1].startsWith('genre') ? 'genre' : 'songs'
    return { section, rest: t.slice((m.index ?? 0) + m[0].length).trim() }
  }
  if (/\bminutes?\b/.test(t)) return { section: 'minutes', rest: '' }
  return null
}

const RANKED = /^#?\s*(\d{1,2})[.):]?\s+(.+)$/
const isNumberOnly = (t: string) => /^[\d.,\s ]+$/.test(t) && /\d/.test(t)

/** "48,213", "48.213", "48 213" or "48213" → 48213. */
function parseCount(text: string): number | null {
  const m = text.match(/\d{1,3}(?:[.,\s ]\d{3})+|\d{2,7}/)
  if (!m) return null
  const n = Number(m[0].replace(/\D/g, ''))
  // A year has 525,600 minutes; anything outside 10..that is a misread.
  return n >= 10 && n <= 525_600 ? n : null
}

/** Strips OCR bullets and stray marks from the ends of a name. */
function clean(text: string): string {
  return text
    .replace(/\s+/g, ' ')
    .replace(/^[^\p{L}\p{N}"'(]+/u, '')
    .replace(/[^\p{L}\p{N})!?'".]+$/u, '')
    .trim()
}

interface Item {
  name: string
  h: number
  sub?: string
}

interface Found {
  artists: Item[]
  songs: Item[]
  minutes: number | null
  genre: string | null
}

/** Reads one column, top to bottom. */
function readColumn(entries: Segment[], found: Found) {
  let section: Section | null = null
  let list: Item[] = []
  let numbered = false

  for (let i = 0; i < entries.length; i++) {
    const e = entries[i]
    const last = list.at(-1)
    const listOpen = section === 'artists' || section === 'songs'
    const smallDetail = !!(listOpen && last && e.h < last.h * 0.88)

    let header = headerOf(e.text)
    // A small "3,204 minutes" under an artist is a detail, not the minutes header.
    if (header?.section === 'minutes' && smallDetail && /\d/.test(e.text)) header = null
    if (header) {
      section = header.section
      numbered = false
      list = []
      if (section === 'artists' || section === 'songs') {
        found[section] = found[section].length >= MAX_ITEMS ? found[section] : list
      } else if (section === 'minutes') {
        const own = parseCount(e.text)
        const next = entries[i + 1] && isNumberOnly(entries[i + 1].text) ? parseCount(entries[i + 1].text) : null
        const prev = entries[i - 1] && isNumberOnly(entries[i - 1].text) ? parseCount(entries[i - 1].text) : null
        const n = own ?? next ?? prev
        if (n) found.minutes = Math.max(found.minutes ?? 0, n)
        if (own === null && next !== null) i++
        section = null
      } else if (section === 'genre' && header.rest) {
        found.genre ??= clean(e.text.slice(e.text.toLowerCase().lastIndexOf('genre') + 5).replace(/^s\b/, ''))
        section = null
      }
      continue
    }

    if (section === 'genre') {
      if (!isNumberOnly(e.text)) {
        found.genre ??= clean(e.text)
        section = null
      }
      continue
    }
    if (!listOpen || isNumberOnly(e.text)) continue

    const ranked = e.text.match(RANKED)
    if (ranked && Number(ranked[1]) >= 1 && Number(ranked[1]) <= 10) {
      numbered = true
      if (list.length < MAX_ITEMS) list.push({ name: clean(ranked[2]), h: e.h })
    } else if (last && numbered && smallDetail) {
      // Only trusted in numbered lists: in decorative fonts, sizes within one list vary by ~20%.
      last.sub = clean(last.sub ? `${last.sub} ${e.text}` : e.text)
    } else if (last && numbered) {
      // Same size, no number: a long name that wrapped.
      last.name = clean(`${last.name} ${e.text}`)
    } else if (!numbered && list.length < MAX_ITEMS && e.text.length <= 60) {
      list.push({ name: clean(e.text), h: e.h })
    }
  }
}

/** Splits rows into columns wherever a row holds two or more section headers. */
function toColumns(rows: Segment[][]): Segment[][] {
  const columns: Segment[][] = [[]]
  let starts: number[] = []
  for (const row of rows) {
    const headers = row.filter((s) => headerOf(s.text))
    if (headers.length >= 2) starts = row.map((s) => s.x0)
    else if (headers.length === 1 && row.length === 1) starts = []

    if (starts.length < 2) {
      columns[0].push({ text: row.map((s) => s.text).join(' '), x0: row[0].x0, h: median(row.map((s) => s.h)) })
      continue
    }
    for (const seg of row) {
      let col = 0
      starts.forEach((x, n) => {
        if (seg.x0 >= x - seg.h) col = n
      })
      ;(columns[col] ??= []).push(seg)
    }
  }
  return columns.filter(Boolean)
}

function toSong(item: Item): QuickSong {
  if (item.sub) return { title: item.name, artist: item.sub }
  const split = item.name.match(/^(.+?)\s+[-–—]\s+(.+)$/)
  return split ? { title: split[1], artist: split[2] } : { title: item.name }
}

function detectSource(text: string): QuickSource | null {
  if (/you\s*tube\s*music|yt\s*music/i.test(text)) return 'ytmusic'
  if (/spotify/i.test(text)) return 'spotify'
  return null
}

function detectYear(text: string): number | null {
  const counts = new Map<number, number>()
  for (const m of text.matchAll(/\b(20[1-3]\d)\b/g)) counts.set(Number(m[1]), (counts.get(Number(m[1])) ?? 0) + 1)
  return [...counts].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null
}

export function parseScreenshot(words: OcrWord[]): ScreenshotReading {
  const rows = toRows(words)
  const text = rows.map((r) => r.map((s) => s.text).join(' ')).join('\n')
  const found: Found = { artists: [], songs: [], minutes: null, genre: null }
  for (const column of toColumns(rows)) readColumn(column, found)

  return {
    source: detectSource(text),
    year: detectYear(text),
    artists: found.artists.map((a) => a.name).filter(Boolean),
    songs: found.songs.map(toSong).filter((s) => s.title),
    minutes: found.minutes,
    genre: found.genre || null,
  }
}
