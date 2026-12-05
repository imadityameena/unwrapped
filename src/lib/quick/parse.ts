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
  /** Top and bottom edges, in image pixels. */
  y0: number
  y1: number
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
    y0: Math.min(...words.map((w) => w.y0)),
    y1: Math.max(...words.map((w) => w.y1)),
    words,
  }
}

/**
 * List markers other than digits. YouTube Music numbers its lists with circled digits
 * (❶ ❷ ❸), which OCR reads as ©, @, O or e. Symbols are always markers; letter look-alikes
 * only once a list has shown real markers, so a song like "O Sanam" stays whole.
 */
// Sometimes with a stray bracket: "©)", "(@", "¢)".
const STRONG_MARKER = /^[([]?[©@®¢€●•◉⊙○◯⓿\u2776-\u277F\u2460-\u2473\u2780-\u2793\u24F5-\u24FE][)\]]?$/u
const WEAK_MARKER = /^[OoQ0eG][)\]]?$/
const isMarker = (t: string) => RANK_ONLY.test(t) || STRONG_MARKER.test(t)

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
      if (segs[i].words.length === 1 && isMarker(segs[i].words[0].text) && !isMarker(next[0].text)) {
        segs[i].words.push(...next)
        segs.splice(i + 1, 1)
      }
    }
    return segs.map((s) => {
      const seg = segmentOf(s.words)
      // Size comes from the name, not the rank number.
      return s.words.length > 1 && isMarker(s.words[0].text) ? { ...seg, h: median(s.words.slice(1).map(sizeOf)) } : seg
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
  const fuzzy = fuzzyHeader(t)
  if (fuzzy) return fuzzy
  // Other card labels ("Top Podcast", "Top Album", "Listening age"): their content is not ours, but they end the section above.
  if (/^(your |my )?top [a-z]+( [a-z]+)?$/.test(t) || /^(listening age|wrapped club)\b/.test(t)) return { section: 'other', rest: '', single: true }
  return null
}

/** Header words as OCR mangles them in stylized pills: "(_TopsoNas" → TOP SONGS. */
const HEADER_WORDS: [string, Section, boolean][] = [
  ['topsongs', 'songs', false],
  ['toptracks', 'songs', false],
  ['topartists', 'artists', false],
  ['topsong', 'songs', true],
  ['topartist', 'artists', true],
  ['topgenre', 'genre', true],
]

function editDistance(a: string, b: string): number {
  const d = Array.from({ length: b.length + 1 }, (_, j) => j)
  for (let i = 1; i <= a.length; i++) {
    let prev = d[0]
    d[0] = i
    for (let j = 1; j <= b.length; j++) {
      const keep = d[j]
      d[j] = Math.min(d[j] + 1, d[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1))
      prev = keep
    }
  }
  return d[b.length]
}

function fuzzyHeader(t: string): Header | null {
  // Only short label-like text: a header pill holds two words.
  if (t.split(' ').length > 3) return null
  const compact = t.replace(/[^a-z]/g, '')
  if (compact.length < 6 || compact.length > 13) return null
  let best: [number, Section, boolean] | null = null
  for (const [word, section, single] of HEADER_WORDS) {
    const dist = editDistance(compact, word)
    // Exact plural/singular wins over a closer-looking mangled other word.
    if (dist <= (word.length >= 9 ? 2 : 1) && (!best || dist < best[0])) best = [dist, section, single]
  }
  return best && { section: best[1], rest: '', single: best[2] }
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
export function parseCount(text: string): number | null {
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
  /** Top of the item, and bottom of its last line so far. */
  y0: number
  y1: number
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
  /** Marker-led lists with no header read above them ("TOP SONGS" in a pill OCR missed). */
  unnamed: List[]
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

/**
 * A line without a rank under a numbered item: a wrapped name, or the next item whose rank
 * wasn't read? Once the list has a rhythm (two items), a line a full step down is a new item.
 */
function startsNewItem(list: Item[], e: Segment, next?: Segment): boolean {
  if (list.length < 2) return false
  // If the next line carries the next rank number, this one is the current name wrapping.
  const n = next?.text.match(RANKED)
  if (n && Number(n[1]) === list.length + 1) return false
  const steps = list.slice(1).map((it, n) => it.y0 - list[n].y0)
  const step = median(steps)
  return step > 0 && e.y0 - list[list.length - 1].y0 > 0.7 * step && e.y0 - list[list.length - 1].y1 > 0.3 * e.h
}

function listOver(list: Item[], e: Segment): boolean {
  const last = list[list.length - 1]
  if (list.length >= 2) {
    const step = median(list.slice(1).map((it, n) => it.y0 - list[n].y0))
    return step > 0 && e.y0 - last.y0 > 2.2 * step
  }
  return e.y0 - last.y1 > 5 * Math.max(e.h, last.h)
}

/** Reads one column, top to bottom. */
function readColumn(entries: Segment[], found: Found) {
  let section: Section | null = null
  let list: Item[] = []
  let numbered = false
  let single = false
  let current: List | null = null
  let markers = 0
  let pending: Segment | null = null
  let genreHeader: Segment | null = null
  /** A numbered slot whose name wasn't read: keeps the list's rhythm, and is dropped if nothing fills it. */
  const holdPlace = (m: Segment) => {
    if (section !== 'artists' && section !== 'songs' && section !== 'other') return
    if (!numbered) {
      numbered = true
      list.length = 0
      if (current) current.strength = STRENGTH.numbered
    }
    if (list.length < MAX_ITEMS) list.push({ name: '', h: m.h, conf: 0, x: m.words[0].x1 + m.h, rankX: m.x0, y0: m.y0, y1: m.y1 })
  }

  for (let i = 0; i < entries.length; i++) {
    const e = entries[i]
    const last = list.at(-1)
    // Bulleted lines ("© Thodi Der") with no section: a list whose header wasn't read.
    if (section === null && e.words.length > 1 && STRONG_MARKER.test(e.words[0].text) && !headerOf(e.text)) {
      section = 'other'
      numbered = false
      markers = 0
      single = false
      list = []
      current = { items: list, strength: STRENGTH.plain }
      found.unnamed.push(current)
    }
    const listOpen = section === 'artists' || section === 'songs' || (section === 'other' && current !== null && found.unnamed.includes(current))
    const smallDetail = !!(listOpen && last && e.h < last.h * 0.88)

    let header = headerOf(e.text)
    // A small "3,204 minutes" under an artist is a detail, not the minutes header.
    if (header?.section === 'minutes' && smallDetail && /\d/.test(e.text)) header = null
    if (header) {
      if (header.section === 'genre') genreHeader = e
      section = header.section
      numbered = false
      markers = 0
      pending = null
      single = header.single
      list = []
      current = null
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
      // A genre is a few plain words right under its label, never a link or a number.
      if (genreHeader && e.y0 - genreHeader.y1 > 4 * Math.max(e.h, genreHeader.h)) section = null
      else if (!isNumberOnly(e.text) && !isStat(e.text) && /^[\p{L}&'\- ]{2,40}$/u.test(e.text.trim()) && e.text.trim().split(/\s+/).length <= 4) {
        setGenre(found, e.text, e.conf)
        section = null
      }
      continue
    }
    if (!listOpen || isNumberOnly(e.text)) continue

    const ranked = e.text.match(RANKED)
    const first = e.words[0]?.text ?? ''
    const markerLike = STRONG_MARKER.test(first) || (WEAK_MARKER.test(first) && markers >= 2)
    if (e.words.length === 1 && markerLike) {
      // A marker on its own: its name is the next segment on the same line, or wasn't read.
      markers++
      if (pending) holdPlace(pending)
      pending = e
      continue
    }
    let fromPending: string | null = null
    if (pending) {
      if (Math.abs(e.y0 - pending.y0) < Math.max(e.h, pending.h)) fromPending = e.text
      else holdPlace(pending)
      pending = null
    }
    const marked = fromPending ?? (e.words.length > 1 && markerLike ? e.words.slice(1).map((w) => w.text).join(' ') : null)
    const name = ranked && Number(ranked[1]) >= 1 && Number(ranked[1]) <= 10 && !isStat(ranked[2]) ? ranked[2] : marked && !isStat(marked) ? marked : null
    if (name) {
      if (marked && !fromPending) markers++
      if (!numbered) {
        // A numbered list is the real thing: drop anything guessed before the first number.
        numbered = true
        list.length = 0
        if (current) current.strength = STRENGTH.numbered
      }
      const nameX = isMarker(first) && e.words[1] ? e.words[1].x0 : e.x0
      if (list.length < MAX_ITEMS) list.push({ name: clean(name), h: e.h, conf: e.conf, x: nameX, rankX: e.x0, y0: e.y0, y1: e.y1 })
    } else if (isStat(e.text)) {
      continue
    } else if (last && numbered && listOver(list, e)) {
      // Far below the list's rhythm ("CHILL EXPLORER" under a top 5): the list is over.
      section = null
    } else if (last && numbered && e.y0 < last.y1 - 0.3 * e.h && e.x0 > last.x) {
      // A stray piece of the last item's own line ("Sankatmochan Han" + "in..."): not a new line.
      continue
    } else if (last && numbered && e.text.length > 2 && Math.min(Math.abs(e.x0 - last.x), Math.abs(e.x0 - last.rankX)) > 1.5 * Math.max(e.h, last.h)) {
      // Not lined up with the list ("You listened for" under a song list): the list is over.
      section = null
    } else if (last && numbered && markers >= 1 && !list.some((it) => it.sub) && Math.abs(e.x0 - last.x) < Math.max(e.h, last.h) && e.y0 - last.y1 > 0.2 * e.h) {
      // A bulleted list (YouTube Music) has no artist lines and no wrapped names: a line lined up
      // with the names, below the last one, is the next item whose bullet wasn't read.
      if (list.length < MAX_ITEMS) list.push({ name: clean(e.text), h: e.h, conf: e.conf, x: e.x0, rankX: last.rankX, y0: e.y0, y1: e.y1 })
    } else if (last && numbered && last.sub && !smallDetail) {
      // Name-sized text after a song's artist line: the next song, whose rank number was not read.
      if (list.length < MAX_ITEMS) list.push({ name: clean(e.text), h: e.h, conf: e.conf, x: e.x0, rankX: last.rankX, y0: e.y0, y1: e.y1 })
    } else if (last && numbered && smallDetail && last.sub && !/[,&]$/.test(last.sub)) {
      // An artist line is one line unless it visibly continues ("Pritam, Arijit Singh,").
      continue
    } else if (last && numbered && smallDetail) {
      // Only trusted in numbered lists: in decorative fonts, sizes within one list vary by ~20%.
      last.sub = clean(last.sub ? `${last.sub} ${e.text}` : e.text)
    } else if (last && numbered && startsNewItem(list, e, entries[i + 1])) {
      // Same size, no number, but a full item's spacing below the last: its rank wasn't read.
      if (list.length < MAX_ITEMS) list.push({ name: clean(e.text), h: e.h, conf: e.conf, x: e.x0, rankX: last.rankX, y0: e.y0, y1: e.y1 })
    } else if (last && numbered) {
      // Same size, no number: a long name that wrapped.
      last.name = clean(`${last.name} ${e.text}`)
      last.conf = last.name === clean(e.text) ? e.conf : Math.min(last.conf, e.conf)
      last.y1 = e.y1
    } else if (!numbered && list.length < (single ? 1 : MAX_ITEMS) && e.text.length <= 60) {
      list.push({ name: clean(e.text), h: e.h, conf: e.conf, x: e.x0, rankX: e.x0, y0: e.y0, y1: e.y1 })
    }
  }
}

/**
 * A bulleted list with no header beside one that has one (YouTube Music puts "TOP SONGS" and
 * "TOP ARTISTS" in pills that OCR can miss): it's the other kind.
 */
function nameUnnamed(found: Found) {
  const lists = found.unnamed.filter((l) => l.items.filter((i) => i.name).length >= 3)
  if (!lists.length) return
  const has = (k: 'artists' | 'songs') => found[k].some((l) => l.strength >= STRENGTH.plain && l.items.some((i) => i.name))
  const pick = best(lists, 'songs')!.list
  // A guess, so it never outranks a list under a real header.
  pick.strength = STRENGTH.single
  if (has('artists') && !has('songs')) found.songs.push(pick)
  else if (has('songs') && !has('artists')) found.artists.push(pick)
}

/**
 * "minutes" read with no number in its column: the number is the big figure just above it
 * (or on its line), which column splitting may have put elsewhere.
 */
function minutesNearLabel(rows: Segment[][], found: Found) {
  const all = rows.flat()
  const right = (s: Segment) => s.words[s.words.length - 1].x1
  for (const label of all) {
    if (headerOf(label.text)?.section !== 'minutes' || parseCount(label.text) !== null) continue
    let pick: Segment | null = null
    for (const s of all) {
      if (s === label || !isNumberOnly(s.text) || parseCount(s.text) === null) continue
      const above = label.y0 - s.y1
      const sameLine = Math.abs(s.y0 - label.y0) < Math.max(s.h, label.h) && right(s) <= label.x0 + label.h
      const overlaps = s.x0 < right(label) + 2 * label.h && right(s) > label.x0 - 2 * label.h
      if (!(sameLine || (above > -label.h && above < 2 * Math.max(label.h, s.h * 0.5) && overlaps))) continue
      if (!pick || s.h > pick.h) pick = s
    }
    const n = pick ? parseCount(pick.text) : null
    if (pick && n && (found.minutes === null || pick.conf > found.minutesConf)) {
      found.minutes = n
      found.minutesConf = pick.conf
    }
  }
}

/** Splits rows into columns wherever a row holds two or more section headers. */
function toColumns(rows: Segment[][]): Segment[][] {
  const columns: Segment[][] = [[]]
  let starts: number[] = []
  let refine = false
  /** The last header read while in one column, in case it turns out to head a column further right. */
  let lastHeader: { entry: Segment; x0: number } | null = null
  const ledByMarker = (s: Segment) => isMarker(s.words[0].text) || RANKED.test(s.text)

  for (const row of rows) {
    const headers = row.filter((s) => headerOf(s.text))
    if (headers.length >= 2) {
      starts = row.map((s) => s.x0)
      refine = true
    } else if (headers.length === 1 && row.length === 1) starts = []
    else if (refine && starts.length >= 2) {
      // The first row under the headers. A centred header ("TOP ARTISTS" in a pill) starts right
      // of its list, so each column edge moves left to where that column's first item starts.
      starts = starts.map((x, n) => {
        if (n === 0) return x
        const near = row.filter((s) => s.x0 > starts[n - 1] + 2 * s.h && s.x0 <= x + s.h).map((s) => s.x0)
        return near.length ? Math.min(x, ...near) : x
      })
      refine = false
    } else if (starts.length < 2 && row.filter(ledByMarker).length >= 2) {
      // Two numbered lists side by side, but only one header was read: split them anyway.
      starts = row.filter(ledByMarker).map((s) => s.x0)
      if (lastHeader) {
        const col = starts.reduce((c, x, n) => (lastHeader!.x0 >= x - lastHeader!.entry.h ? n : c), 0)
        if (col > 0) {
          columns[0].splice(columns[0].indexOf(lastHeader.entry), 1)
          ;(columns[col] ??= []).push(lastHeader.entry)
        }
      }
    }

    if (starts.length < 2) {
      const entry = segmentOf(row.flatMap((s) => s.words))
      columns[0].push(entry)
      if (headers.length === 1) lastHeader = { entry, x0: headers[0].x0 }
      continue
    }
    // Word by word, so cells that sit close together ("Karan Aujla   Inaam") still split at the column edge.
    const colOf = (x0: number, h: number) => starts.reduce((col, x, n) => (x0 >= x - h ? n : col), 0)
    for (const seg of row) {
      const byCol = new Map<number, OcrWord[]>()
      seg.words.forEach((w, k) => {
        // A rank stays with the name after it.
        const ref = isMarker(w.text) && seg.words[k + 1] ? seg.words[k + 1] : w
        const col = k > 0 && isMarker(seg.words[k - 1].text) ? colOf(w.x0, seg.h) : colOf(ref.x0, seg.h)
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
  const found: Found = { artists: [], songs: [], unnamed: [], minutes: null, genre: null, genreConf: 0, minutesConf: 0 }
  for (const column of toColumns(rows)) readColumn(column, found)
  nameUnnamed(found)
  if (found.minutes === null) minutesNearLabel(rows, found)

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
