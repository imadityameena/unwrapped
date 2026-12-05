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
  /** Mean OCR confidence of its words, 0–100. */
  conf: number
  words: OcrWord[]
}

type Section = 'artists' | 'songs' | 'genre' | 'minutes' | 'other'

/** Font-size stand-in for a word. Without tall letters, scale the box (x-height) up to roughly cap height. */
const sizeOf = (w: OcrWord) => w.size ?? (w.y1 - w.y0) * 1.3

const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b)
  return s.length ? s[Math.floor(s.length / 2)] : 0
}

const RANK_ONLY = /^#?\d{1,2}[.)]?$/

function segmentOf(words: OcrWord[]): Segment {
  return {
    text: words.map((w) => w.text).join(' '),
    x0: words[0].x0,
    h: median(words.map(sizeOf)),
    conf: words.reduce((s, w) => s + w.confidence, 0) / words.length,
    words,
  }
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

  // A rank centred beside a title and its artist line ("#1 [art] Chai at 2am / Rhea Kapoor")
  // lands on a row of its own. It belongs to the neighbouring row with the bigger text (the title).
  const sizeOfRow = (r: (typeof rows)[number]) => median(r.words.map(sizeOf))
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i]
    if (r.words.length !== 1 || !RANK_ONLY.test(r.words[0].text)) continue
    const rank = r.words[0]
    const fits = (o: (typeof rows)[number] | undefined) =>
      o && Math.abs(o.yc - r.yc) < 1.5 * r.h && o.words.every((w) => w.x0 > rank.x1 && !RANK_ONLY.test(w.text))
    const above = fits(rows[i - 1]) ? rows[i - 1] : undefined
    const below = fits(rows[i + 1]) ? rows[i + 1] : undefined
    const target = above && below ? (sizeOfRow(below) > sizeOfRow(above) * 1.1 ? below : above) : (above ?? below)
    if (target) {
      target.words.push(rank)
      rows.splice(i--, 1)
    }
  }

  return rows.map((row): Segment[] => {
    // Album art and artist photos get read as a letter or two ("B", "BB") with a box far taller than the text beside them.
    const typical = median(row.words.filter((w) => w.text.length > 2).map((w) => w.y1 - w.y0))
    const ws = row.words
      .filter((w) => !(typical && w.text.length <= 2 && !/\d/.test(w.text) && w.y1 - w.y0 > 2.2 * typical))
      .sort((a, b) => a.x0 - b.x0)
    if (!ws.length) return []
    const h = median(ws.map(sizeOf))
    const segs: { words: OcrWord[] }[] = []
    for (const w of ws) {
      const last = segs.at(-1)
      const prev = last?.words.at(-1)
      if (last && prev && w.x0 - prev.x1 <= 1.5 * h) last.words.push(w)
      else segs.push({ words: [w] })
    }
    // A rank set apart from its name ("1  [photo]  Rhea Kapoor") belongs with the next segment,
    // unless that segment has its own rank: then the name between them was not read.
    for (let i = segs.length - 2; i >= 0; i--) {
      const next = segs[i + 1].words
      if (segs[i].words.length === 1 && RANK_ONLY.test(segs[i].words[0].text) && !RANK_ONLY.test(next[0].text)) {
        segs[i].words.push(...next)
        segs.splice(i + 1, 1)
      }
    }
    return segs.map((s) => {
      const seg = segmentOf(s.words)
      // Size comes from the name, not the rank number.
      return s.words.length > 1 && RANK_ONLY.test(s.words[0].text) ? { ...seg, h: median(s.words.slice(1).map(sizeOf)) } : seg
    })
  })
}

const normalize = (t: string) =>
  t
    .toLowerCase()
    .replace(/[^a-z0-9&]+/g, ' ')
    .trim()

interface Header {
  section: Section
  rest: string
  /** "Top Artist" introduces one name; "Top Artists" a list. */
  single: boolean
}

function headerOf(text: string): Header | null {
  if (RANKED.test(text)) return null
  const t = normalize(text)
  // "op" / "lop": the T of "Top" is often lost against a background.
  const m = t.match(/\b[tlf]?op (artist|song|track|genre)(s?)\b/)
  if (m) {
    const section: Section = m[1] === 'artist' ? 'artists' : m[1] === 'genre' ? 'genre' : 'songs'
    return { section, rest: t.slice((m.index ?? 0) + m[0].length).trim(), single: !m[2] }
  }
  if (/\bminutes?\b/.test(t)) return { section: 'minutes', rest: '', single: true }
  // Other card labels ("Top Podcast", "Top Album", "Listening age"): their content is not ours, but they end the section above.
  if (/^(your |my )?top [a-z]+( [a-z]+)?$/.test(t) || /^(listening age|wrapped club)\b/.test(t)) return { section: 'other', rest: '', single: true }
  return null
}

/**
 * Stat lines that sit next to names: "Top 4% fan", "34 plays", "1,204 minutes", "Top 3 artists".
 * The number must lead the unit, so names like "The Velvet Hours" or "24 Carat" are safe.
 */
const STAT = /%|\btop \d|\d[\d,.]*\s*(k\s*)?(plays?|played|streams?|fans?|listeners?|minutes?|mins?|hours?|hrs?|times|days?|songs?|artists?|genres?)\b/i
const isStat = (text: string) => /\d/.test(text) && text.trim().split(/\s+/).length <= 6 && STAT.test(text)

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
  conf: number
  /** Left edge of the name, and of its rank number: detail and wrapped lines line up with one of them. */
  x: number
  rankX: number
  sub?: string
}

/** How much a list can be trusted: a numbered list beats a plain list, which beats a single "Top Artist" name. */
const STRENGTH = { single: 1, plain: 2, numbered: 3 } as const

interface List {
  items: Item[]
  strength: number
}

interface Found {
  artists: List[]
  songs: List[]
  minutes: number | null
  genre: string | null
  genreConf: number
  minutesConf: number
}

/**
 * One number to compare lists, here and across screenshots: trust first, then length,
 * then (songs) how many name their artist, then OCR confidence as the tie-break.
 */
function scoreOf(list: List, kind: 'artists' | 'songs'): number {
  const items = list.items.filter((i) => i.name)
  if (!items.length) return 0
  const conf = items.reduce((s, i) => s + i.conf, 0) / items.length
  const subs = kind === 'songs' ? items.filter((i) => i.sub).length : 0
  return list.strength * 1000 + items.length * 100 + subs * 10 + conf / 10
}

const best = (lists: List[], kind: 'artists' | 'songs') =>
  lists.map((list) => ({ list, score: scoreOf(list, kind) })).sort((a, b) => b.score - a.score)[0]

/** Reads one column, top to bottom. */
function readColumn(entries: Segment[], found: Found) {
  let section: Section | null = null
  let list: Item[] = []
  let numbered = false
  let single = false
  let current: List | null = null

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
      single = header.single
      list = []
      if (section === 'artists' || section === 'songs') {
        current = { items: list, strength: single ? STRENGTH.single : STRENGTH.plain }
        found[section].push(current)
      } else if (section === 'minutes') {
        const own = parseCount(e.text)
        const next = entries[i + 1] && isNumberOnly(entries[i + 1].text) ? parseCount(entries[i + 1].text) : null
        const prev = entries[i - 1] && isNumberOnly(entries[i - 1].text) ? parseCount(entries[i - 1].text) : null
        const n = own ?? next ?? prev
        const conf = own !== null ? e.conf : next !== null ? entries[i + 1].conf : (entries[i - 1]?.conf ?? 0)
        // Several numbers on one card ("14,179 minutes … 236 hours"): keep the clearest read, then the larger.
        if (n && (found.minutes === null || conf > found.minutesConf || (conf === found.minutesConf && n > found.minutes))) {
          found.minutes = n
          found.minutesConf = conf
        }
        if (own === null && next !== null) i++
        section = null
      } else if (section === 'genre' && header.rest) {
        setGenre(found, e.text.slice(e.text.toLowerCase().lastIndexOf('genre') + 5).replace(/^s\b/, ''), e.conf)
        section = null
      }
      continue
    }

    if (section === 'genre') {
      if (!isNumberOnly(e.text) && !isStat(e.text)) {
        setGenre(found, e.text, e.conf)
        section = null
      }
      continue
    }
    if (!listOpen || isNumberOnly(e.text)) continue

    const ranked = e.text.match(RANKED)
    if (ranked && Number(ranked[1]) >= 1 && Number(ranked[1]) <= 10 && !isStat(ranked[2])) {
      if (!numbered) {
        // A numbered list is the real thing: drop anything guessed before the first number.
        numbered = true
        list.length = 0
        if (current) current.strength = STRENGTH.numbered
      }
      const nameX = RANK_ONLY.test(e.words[0].text) && e.words[1] ? e.words[1].x0 : e.x0
      if (list.length < MAX_ITEMS) list.push({ name: clean(ranked[2]), h: e.h, conf: e.conf, x: nameX, rankX: e.x0 })
    } else if (isStat(e.text)) {
      continue
    } else if (last && numbered && Math.min(Math.abs(e.x0 - last.x), Math.abs(e.x0 - last.rankX)) > 1.5 * Math.max(e.h, last.h)) {
      // Not lined up with the list ("You listened for" under a song list): the list is over.
      section = null
    } else if (last && numbered && last.sub && !smallDetail) {
      // Name-sized text after a song's artist line: the next song, whose rank number was not read.
      if (list.length < MAX_ITEMS) list.push({ name: clean(e.text), h: e.h, conf: e.conf, x: e.x0, rankX: last.rankX })
    } else if (last && numbered && smallDetail && last.sub && !/[,&]$/.test(last.sub)) {
      // An artist line is one line unless it visibly continues ("Pritam, Arijit Singh,").
      continue
    } else if (last && numbered && smallDetail) {
      // Only trusted in numbered lists: in decorative fonts, sizes within one list vary by ~20%.
      last.sub = clean(last.sub ? `${last.sub} ${e.text}` : e.text)
    } else if (last && numbered) {
      // Same size, no number: a long name that wrapped.
      last.name = clean(`${last.name} ${e.text}`)
      last.conf = Math.min(last.conf, e.conf)
    } else if (!numbered && list.length < (single ? 1 : MAX_ITEMS) && e.text.length <= 60) {
      list.push({ name: clean(e.text), h: e.h, conf: e.conf, x: e.x0, rankX: e.x0 })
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
      columns[0].push(segmentOf(row.flatMap((s) => s.words)))
      continue
    }
    // Word by word, so cells that sit close together ("Karan Aujla   Inaam") still split at the column edge.
    const colOf = (x0: number, h: number) => starts.reduce((col, x, n) => (x0 >= x - h ? n : col), 0)
    for (const seg of row) {
      const byCol = new Map<number, OcrWord[]>()
      seg.words.forEach((w, k) => {
        // A rank stays with the name after it.
        const ref = RANK_ONLY.test(w.text) && seg.words[k + 1] ? seg.words[k + 1] : w
        const col = k > 0 && RANK_ONLY.test(seg.words[k - 1].text) ? colOf(w.x0, seg.h) : colOf(ref.x0, seg.h)
        byCol.set(col, [...(byCol.get(col) ?? []), w])
      })
      for (const [col, ws] of byCol) {
        const part = segmentOf(ws)
        ;(columns[col] ??= []).push({ ...part, h: seg.h })
      }
    }
  }
  return columns.filter(Boolean)
}

/** Words common in genre names. A misread word one letter away from exactly one of these is corrected ("Deci" → "Desi"). */
const GENRE_WORDS = (
  'pop rock indie desi punjabi bollywood filmi hindi tamil telugu malayalam kannada marathi bengali sufi ghazal qawwali ' +
  'hip hop rap trap drill grime r&b soul funk jazz blues gospel country folk americana bluegrass ' +
  'edm house techno trance dubstep electronic electronica dance disco ambient lo-fi lofi chill synthwave ' +
  'metal punk emo grunge alternative alt shoegaze psychedelic progressive hard soft classic classical modern ' +
  'latin reggaeton reggae dancehall afrobeats afrobeat afro amapiano k-pop j-pop c-pop anime opera orchestral soundtrack ' +
  'acoustic singer-songwriter urban contemporary underground new wave romantic devotional instrumental'
).split(' ')

function distanceOne(a: string, b: string): boolean {
  if (a === b || Math.abs(a.length - b.length) > 1) return false
  let i = 0
  while (i < a.length && a[i] === b[i]) i++
  if (a.length === b.length) return a.slice(i + 1) === b.slice(i + 1)
  return a.length > b.length ? a.slice(i + 1) === b.slice(i) : a.slice(i) === b.slice(i + 1)
}

function fixGenreWord(word: string): string {
  const w = word.toLowerCase()
  if (w.length < 3 || GENRE_WORDS.includes(w)) return word
  const near = GENRE_WORDS.filter((g) => g.length >= 3 && distanceOne(w, g))
  if (near.length !== 1) return word
  const fix = near[0]
  return word[0] === word[0].toUpperCase() ? fix[0].toUpperCase() + fix.slice(1) : fix
}

/** OCR often drops the space in display fonts ("DesiPop" → "Desi Pop") and swaps a letter ("Deci" → "Desi"). */
const genreName = (text: string) =>
  clean(text)
    .replace(/(\p{Ll})(\p{Lu})/gu, '$1 $2')
    .split(' ')
    .map(fixGenreWord)
    .join(' ')

function setGenre(found: Found, text: string, conf: number) {
  const name = genreName(text)
  if (name && (!found.genre || conf > found.genreConf)) {
    found.genre = name
    found.genreConf = conf
  }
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
  const found: Found = { artists: [], songs: [], minutes: null, genre: null, genreConf: 0, minutesConf: 0 }
  for (const column of toColumns(rows)) readColumn(column, found)

  const artists = best(found.artists, 'artists')
  const songs = best(found.songs, 'songs')
  return {
    source: detectSource(text),
    year: detectYear(text),
    artists: artists?.list.items.map((a) => a.name).filter(Boolean) ?? [],
    songs: songs?.list.items.map(toSong).filter((s) => s.title) ?? [],
    minutes: found.minutes,
    genre: found.genre || null,
    score: { artists: artists?.score ?? 0, songs: songs?.score ?? 0, genre: found.genre ? found.genreConf : 0, minutes: found.minutes ? found.minutesConf : 0 },
  }
}
