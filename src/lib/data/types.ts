/**
 * The normalized data model. Every export format is parsed into these shapes,
 * so insights never need to know which file a record came from.
 *
 * All timestamps are UTC epoch milliseconds. Convert to local time only when
 * computing insights (hour of day, weekday, …).
 */

export type ListenKind = 'music' | 'podcast' | 'audiobook'

export interface Listen {
  /** When playback ended (UTC ms). Spotify records end time, not start time. */
  ts: number
  /** Milliseconds actually played. */
  ms: number
  kind: ListenKind
  /** Track, episode or chapter name. */
  title: string
  /** Artist, show or audiobook name. */
  artist: string
  album?: string
  /** spotify:track:…, spotify:episode:… or spotify:audiobook:… */
  uri?: string
  skipped?: boolean
  shuffle?: boolean
  /** Device / platform string from extended history, e.g. "android". */
  device?: string
  reasonStart?: string
  reasonEnd?: string
  /** Which export the record came from. Extended history is more detailed. */
  src: 'extended' | 'account'
}

export interface Watch {
  /** When the video was opened (UTC ms). */
  ts: number
  videoId: string
  /** Empty when Takeout only gave the URL (enrichment may fill it). */
  title: string
  channel?: string
  channelId?: string
  /** Watched on YouTube Music rather than YouTube. */
  music: boolean
}

/** Looked up from the YouTube Data API and cached in IndexedDB. */
export interface VideoInfo {
  id: string
  /** Seconds. 0 for live streams / unknown. */
  duration: number
  categoryId?: string
  title?: string
  channel?: string
  channelId?: string
  /** False when the API no longer returns the video (deleted / private). */
  available: boolean
}

export interface YearSummary {
  year: number
  /** Music plays of at least 30 seconds (Spotify's own "stream" rule). */
  streams: number
  listenMs: number
  watches: number
}

export interface CleaningReport {
  spotify: {
    raw: number
    kept: number
    noMetadata: number
    zeroPlay: number
    duplicates: number
    /** Account-data records dropped because extended history covers the same period. */
    overlap: number
  }
  youtube: {
    raw: number
    kept: number
    ads: number
    removed: number
    duplicates: number
    other: number
  }
}

export interface Dataset {
  version: 1
  /** Generated sample data: never saved, never mixed with real data. */
  demo?: boolean
  createdAt: number
  listens: Listen[]
  watches: Watch[]
  /** Keyed by video ID. Missing entries were not looked up (no API key, cap, or offline). */
  videos: Record<string, VideoInfo>
  years: YearSummary[]
  report: CleaningReport
  enrichment: EnrichmentStatus
}

export type EnrichmentStatus =
  | { state: 'done'; looked: number; total: number }
  | { state: 'partial'; looked: number; total: number; reason: string }
  | { state: 'skipped'; reason: string }

/** Spotify counts a play as a stream after 30 seconds. */
export const STREAM_MIN_MS = 30_000
