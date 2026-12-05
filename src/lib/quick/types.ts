/** Quick Mode: a lighter recap read from Wrapped / Recap screenshots instead of a data export. */

export type QuickSource = 'spotify' | 'ytmusic'

export const SOURCE_NAMES: Record<QuickSource, string> = {
  spotify: 'Spotify',
  ytmusic: 'YouTube Music',
}

export interface QuickSong {
  title: string
  artist?: string
}

export interface QuickPlatform {
  artists: string[]
  songs: QuickSong[]
  minutes: number | null
  genre: string | null
}

export interface QuickRecap {
  year: number
  platforms: Partial<Record<QuickSource, QuickPlatform>>
}

/** What one screenshot gave us. Anything not found is empty / null. */
export interface ScreenshotReading extends QuickPlatform {
  /** Guessed from words like "Spotify" or "YouTube Music" in the image. */
  source: QuickSource | null
  year: number | null
}

/** One recognized word with its box, in image pixels. */
export interface OcrWord {
  text: string
  x0: number
  y0: number
  x1: number
  y1: number
  confidence: number
  /** Height of capitals, digits and tall letters: a steadier font-size measure than the box, which grows with descenders. */
  size?: number
}

/** Cap height of a word from its letter boxes, or undefined when it has no tall letters. */
export function capHeight(symbols: { text: string; bbox: { y0: number; y1: number } }[]): number | undefined {
  const tall = symbols.filter((s) => /^[A-Z0-9bdfhklt]$/.test(s.text)).map((s) => s.bbox.y1 - s.bbox.y0)
  if (tall.length === 0) return undefined
  tall.sort((a, b) => a - b)
  return tall[Math.floor(tall.length / 2)]
}

export const emptyPlatform = (): QuickPlatform => ({ artists: [], songs: [], minutes: null, genre: null })

/** Song lists: more songs wins; on a tie, the one that also names the artists. */
const richer = (songs: QuickSong[]) => songs.length * 10 + songs.filter((s) => s.artist).length

/** Fills what `into` is missing from `from`. Longer lists win; the larger minute count wins. */
export function mergePlatform(into: QuickPlatform, from: QuickPlatform): QuickPlatform {
  return {
    artists: from.artists.length > into.artists.length ? from.artists : into.artists,
    songs: richer(from.songs) > richer(into.songs) ? from.songs : into.songs,
    minutes: Math.max(into.minutes ?? 0, from.minutes ?? 0) || null,
    genre: into.genre ?? from.genre,
  }
}

export function hasContent(p: QuickPlatform | undefined): p is QuickPlatform {
  return !!p && (p.artists.length > 0 || p.songs.length > 0 || !!p.minutes || !!p.genre)
}
