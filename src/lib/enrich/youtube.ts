import type { EnrichmentStatus, VideoInfo, Watch } from '../data/types'
import { getVideos, putVideos } from '../storage/db'

/**
 * Looks up video length and category with the YouTube Data API.
 * Only video IDs are sent. Results are cached in IndexedDB.
 *
 * Quota: videos.list costs 1 unit per call of up to 50 IDs, and a key gets
 * 10,000 units a day, shared by every visitor. MAX_LOOKUPS caps one person's
 * share; the newest videos are looked up first since the recap is about the
 * latest year.
 */

const BATCH = 50
const CONCURRENCY = 4
export const MAX_LOOKUPS = 20_000

const ENDPOINT = 'https://www.googleapis.com/youtube/v3/videos'
const FIELDS = 'items(id,contentDetails/duration,snippet(title,channelTitle,channelId,categoryId))'

/** ISO 8601 duration ("PT1H2M3S", "P1DT2H") to seconds. */
export function parseDuration(iso: string | undefined): number {
  const m = iso?.match(/^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+(?:\.\d+)?)S)?)?$/)
  if (!m) return 0
  const [, d, h, min, s] = m
  return Number(d ?? 0) * 86400 + Number(h ?? 0) * 3600 + Number(min ?? 0) * 60 + Math.round(Number(s ?? 0))
}

interface ApiItem {
  id: string
  contentDetails?: { duration?: string }
  snippet?: { title?: string; channelTitle?: string; channelId?: string; categoryId?: string }
}

class QuotaError extends Error {}

async function fetchBatch(ids: string[], key: string): Promise<VideoInfo[]> {
  const url = `${ENDPOINT}?part=contentDetails,snippet&id=${ids.join(',')}&fields=${encodeURIComponent(FIELDS)}&key=${encodeURIComponent(key)}`
  const res = await fetch(url)
  if (res.status === 403 || res.status === 429) throw new QuotaError(`YouTube API refused the request (${res.status}).`)
  if (!res.ok) throw new Error(`YouTube API error ${res.status}`)
  const body = (await res.json()) as { items?: ApiItem[] }

  const found = new Map((body.items ?? []).map((i) => [i.id, i]))
  return ids.map((id): VideoInfo => {
    const item = found.get(id)
    if (!item) return { id, duration: 0, available: false }
    return {
      id,
      duration: parseDuration(item.contentDetails?.duration),
      categoryId: item.snippet?.categoryId,
      title: item.snippet?.title,
      channel: item.snippet?.channelTitle,
      channelId: item.snippet?.channelId,
      available: true,
    }
  })
}

export async function enrichVideos(
  watches: Watch[],
  apiKey: string | undefined,
  onProgress: (looked: number, total: number) => void,
): Promise<{ videos: Record<string, VideoInfo>; status: EnrichmentStatus }> {
  // Unique IDs, newest watch first (watches are sorted oldest first).
  const ids: string[] = []
  const seen = new Set<string>()
  for (let i = watches.length - 1; i >= 0; i--) {
    const id = watches[i].videoId
    if (!seen.has(id)) {
      seen.add(id)
      ids.push(id)
    }
  }

  const cached = await getVideos(ids)
  const videos: Record<string, VideoInfo> = Object.fromEntries(cached)
  const total = ids.length

  if (ids.length === 0) return { videos, status: { state: 'done', looked: 0, total: 0 } }
  if (!apiKey) {
    return {
      videos,
      status: { state: 'skipped', reason: 'No YouTube API key is configured, so video lengths are estimated.' },
    }
  }

  const missing = ids.filter((id) => !cached.has(id))
  const toFetch = missing.slice(0, MAX_LOOKUPS)
  const batches: string[][] = []
  for (let i = 0; i < toFetch.length; i += BATCH) batches.push(toFetch.slice(i, i + BATCH))

  let looked = cached.size
  const state: { failure: string | null } = { failure: null }
  onProgress(looked, total)

  let next = 0
  const workerLoop = async () => {
    while (next < batches.length && !state.failure) {
      const batch = batches[next++]
      try {
        const infos = await fetchBatch(batch, apiKey)
        for (const v of infos) videos[v.id] = v
        await putVideos(infos)
        looked += batch.length
        onProgress(looked, total)
      } catch (err) {
        state.failure =
          err instanceof QuotaError
            ? 'The YouTube lookup limit was reached, so some video lengths are estimated.'
            : "Some video lengths couldn't be looked up (are you offline?), so they are estimated."
      }
    }
  }
  await Promise.all(Array.from({ length: CONCURRENCY }, workerLoop))

  if (state.failure) return { videos, status: { state: 'partial', looked, total, reason: state.failure } }
  if (looked < total) {
    return {
      videos,
      status: { state: 'partial', looked, total, reason: 'Your history is very long, so only your most recent videos were looked up.' },
    }
  }
  return { videos, status: { state: 'done', looked, total } }
}
