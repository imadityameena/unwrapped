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
  /** How trustworthy each list is (see scoreOf in parse.ts), so a numbered top 5 beats a guessed list from another screenshot. */
  score?: { artists: number; songs: number; genre?: number; minutes?: number }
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

/** Score for a list with no parser score (typed in by hand): as trusted as a numbered list. */
const fallback = (p: QuickPlatform): NonNullable<QuickPlatform['score']> => ({
  artists: p.artists.length ? 3000 + p.artists.length * 100 : 0,
  songs: p.songs.length ? 3000 + p.songs.length * 100 + p.songs.filter((s) => s.artist).length * 10 : 0,
})

/** Combines two readings of the same platform, keeping the better list of each kind and the larger minute count. */
export function mergePlatform(into: QuickPlatform, from: QuickPlatform): QuickPlatform {
  const a = into.score ?? fallback(into)
  const b = from.score ?? fallback(from)
  const artistsFrom = from.artists.length > 0 && b.artists > a.artists
  const songsFrom = from.songs.length > 0 && b.songs > a.songs
  // Genre: the one read with more confidence; a typed-in genre (no score) is kept.
  const genreFrom = !!from.genre && (!into.genre || (b.genre ?? 100) > (a.genre ?? 100))
  // Minutes: the clearest read (a misread digit has lower confidence), then the larger.
  const minutesFrom =
    !!from.minutes && (!into.minutes || (b.minutes ?? 100) > (a.minutes ?? 100) || ((b.minutes ?? 100) === (a.minutes ?? 100) && from.minutes > into.minutes))
  return {
    artists: artistsFrom ? from.artists : into.artists,
    songs: songsFrom ? from.songs : into.songs,
    minutes: minutesFrom ? from.minutes : into.minutes,
    genre: genreFrom ? from.genre : into.genre,
    score: { artists: artistsFrom ? b.artists : a.artists, songs: songsFrom ? b.songs : a.songs, genre: genreFrom ? b.genre : a.genre, minutes: minutesFrom ? b.minutes : a.minutes },
  }
}

export function hasContent(p: QuickPlatform | undefined): p is QuickPlatform {
  return !!p && (p.artists.length > 0 || p.songs.length > 0 || !!p.minutes || !!p.genre)
}
