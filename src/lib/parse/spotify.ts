import type { Listen } from '../data/types'

/**
 * Spotify parsers. Each returns normalized listens plus counts of records it
 * had to drop, so the cleaning report can explain what was left out.
 */

export interface ParseResult<T> {
  items: T[]
  raw: number
  noMetadata: number
  zeroPlay: number
}

const str = (v: unknown): string | undefined => (typeof v === 'string' && v.trim() !== '' ? v.trim() : undefined)

/** Extended streaming history: Streaming_History_Audio_*.json */
export function parseSpotifyExtended(data: unknown): ParseResult<Listen> {
  const out: ParseResult<Listen> = { items: [], raw: 0, noMetadata: 0, zeroPlay: 0 }
  if (!Array.isArray(data)) return out

  for (const r of data as Record<string, unknown>[]) {
    out.raw++
    const ms = Number(r.ms_played) || 0
    const ts = Date.parse(String(r.ts ?? ''))
    if (!Number.isFinite(ts)) {
      out.noMetadata++
      continue
    }
    if (ms <= 0) {
      out.zeroPlay++
      continue
    }

    const common = {
      ts,
      ms,
      skipped: r.skipped === true,
      shuffle: r.shuffle === true,
      device: str(r.platform),
      reasonStart: str(r.reason_start),
      reasonEnd: str(r.reason_end),
      src: 'extended' as const,
    }

    const track = str(r.master_metadata_track_name)
    const episode = str(r.episode_name)
    const chapter = str(r.audiobook_chapter_title)

    if (track) {
      out.items.push({
        ...common,
        kind: 'music',
        title: track,
        artist: str(r.master_metadata_album_artist_name) ?? 'Unknown artist',
        album: str(r.master_metadata_album_album_name),
        uri: str(r.spotify_track_uri),
      })
    } else if (episode) {
      out.items.push({
        ...common,
        kind: 'podcast',
        title: episode,
        artist: str(r.episode_show_name) ?? 'Unknown show',
        uri: str(r.spotify_episode_uri),
      })
    } else if (chapter || str(r.audiobook_title)) {
      out.items.push({
        ...common,
        kind: 'audiobook',
        title: chapter ?? str(r.audiobook_title)!,
        artist: str(r.audiobook_title) ?? 'Unknown audiobook',
        uri: str(r.audiobook_uri),
      })
    } else {
      // Local files, removed tracks and video plays have no metadata.
      out.noMetadata++
    }
  }
  return out
}

/** "2024-03-01 18:42" in UTC (account data has minute precision). */
function parseAccountTime(v: unknown): number {
  const s = String(v ?? '')
  const iso = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(s) ? s.replace(' ', 'T') + ':00Z' : s
  return Date.parse(iso)
}

/** Account data: StreamingHistory_music_*.json / StreamingHistory0.json */
export function parseSpotifyAccountMusic(data: unknown): ParseResult<Listen> {
  const out: ParseResult<Listen> = { items: [], raw: 0, noMetadata: 0, zeroPlay: 0 }
  if (!Array.isArray(data)) return out

  for (const r of data as Record<string, unknown>[]) {
    out.raw++
    const ts = parseAccountTime(r.endTime)
    const ms = Number(r.msPlayed) || 0
    const title = str(r.trackName)
    const artist = str(r.artistName)
    if (!Number.isFinite(ts) || !title || !artist || title === 'Unknown Track') {
      out.noMetadata++
      continue
    }
    if (ms <= 0) {
      out.zeroPlay++
      continue
    }
    out.items.push({ ts, ms, kind: 'music', title, artist, src: 'account' })
  }
  return out
}

/** Account data: StreamingHistory_podcast_*.json */
export function parseSpotifyAccountPodcast(data: unknown): ParseResult<Listen> {
  const out: ParseResult<Listen> = { items: [], raw: 0, noMetadata: 0, zeroPlay: 0 }
  if (!Array.isArray(data)) return out

  for (const r of data as Record<string, unknown>[]) {
    out.raw++
    const ts = parseAccountTime(r.endTime)
    const ms = Number(r.msPlayed) || 0
    const title = str(r.episodeName)
    const artist = str(r.podcastName)
    if (!Number.isFinite(ts) || !title || !artist) {
      out.noMetadata++
      continue
    }
    if (ms <= 0) {
      out.zeroPlay++
      continue
    }
    out.items.push({ ts, ms, kind: 'podcast', title, artist, src: 'account' })
  }
  return out
}
