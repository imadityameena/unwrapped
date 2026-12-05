import type { Watch } from '../data/types'

/**
 * Google Takeout watch-history.json parser.
 *
 * An entry looks like:
 *   { header: "YouTube", title: "Watched Some Video",
 *     titleUrl: "https://www.youtube.com/watch?v=abc",
 *     subtitles: [{ name: "Channel", url: "https://www.youtube.com/channel/UC…" }],
 *     time: "2024-03-01T18:42:11.123Z", products: ["YouTube"],
 *     details?: [{ name: "From Google Ads" }] }
 *
 * The "Watched" verb is translated in localized exports (and is a suffix in some
 * languages), so it is detected from the data instead of hard-coded.
 */

export interface YoutubeParseResult {
  items: Watch[]
  raw: number
  ads: number
  removed: number
  other: number
}

interface TakeoutEntry {
  header?: string
  title?: string
  titleUrl?: string
  subtitles?: { name?: string; url?: string }[]
  time?: string
  details?: { name?: string }[]
}

function videoIdOf(url: string | undefined): string | null {
  if (!url) return null
  try {
    const u = new URL(url)
    if (!/(^|\.)youtube\.com$/.test(u.hostname) || u.pathname !== '/watch') return null
    const v = u.searchParams.get('v')
    return v && /^[\w-]{11}$/.test(v) ? v : null
  } catch {
    return null
  }
}

function channelIdOf(url: string | undefined): string | undefined {
  const m = url?.match(/\/channel\/(UC[\w-]{22})/)
  return m?.[1]
}

/**
 * Finds the verb wrapper shared by most titles ("Watched …", "Has visto …",
 * "… angesehen") by testing word-prefixes and word-suffixes of a sample.
 */
export function detectAffixes(titles: string[]): { prefix: string; suffix: string } {
  const sample = titles.slice(0, 200)
  if (sample.length === 0) return { prefix: '', suffix: '' }

  const best = (candidates: Set<string>, test: (t: string, c: string) => boolean) => {
    let pick = ''
    for (const c of candidates) {
      const hits = sample.filter((t) => test(t, c)).length
      if (hits / sample.length >= 0.8 && c.length > pick.length) pick = c
    }
    return pick
  }

  const prefixes = new Set<string>()
  const suffixes = new Set<string>()
  for (const t of sample.slice(0, 30)) {
    const words = t.split(' ')
    for (let n = 1; n <= Math.min(4, words.length - 1); n++) {
      prefixes.add(words.slice(0, n).join(' ') + ' ')
      suffixes.add(' ' + words.slice(-n).join(' '))
    }
  }

  const prefix = best(prefixes, (t, c) => t.startsWith(c))
  const suffix = prefix ? '' : best(suffixes, (t, c) => t.endsWith(c))
  return { prefix, suffix }
}

const isAd = (e: TakeoutEntry) => e.details?.some((d) => /google ads/i.test(d.name ?? '')) ?? false

export function parseYoutubeHistory(data: unknown): YoutubeParseResult {
  const out: YoutubeParseResult = { items: [], raw: 0, ads: 0, removed: 0, other: 0 }
  if (!Array.isArray(data)) return out
  const entries = data as TakeoutEntry[]
  out.raw = entries.length

  const watchTitles = entries.filter((e) => videoIdOf(e.titleUrl) && !isAd(e)).map((e) => e.title ?? '')
  const { prefix, suffix } = detectAffixes(watchTitles)

  for (const e of entries) {
    if (isAd(e)) {
      out.ads++
      continue
    }
    const ts = Date.parse(e.time ?? '')
    const videoId = videoIdOf(e.titleUrl)
    if (!videoId) {
      // Removed / private videos have no link; posts, stories and searches link elsewhere.
      if (!e.titleUrl) out.removed++
      else out.other++
      continue
    }
    if (!Number.isFinite(ts)) {
      out.other++
      continue
    }

    let title = e.title ?? ''
    if (prefix && title.startsWith(prefix)) title = title.slice(prefix.length)
    else if (suffix && title.endsWith(suffix)) title = title.slice(0, -suffix.length)
    title = title.trim()
    // When Takeout lost the title it puts the URL there instead.
    if (/^https?:\/\//.test(title)) title = ''

    const ch = e.subtitles?.[0]
    out.items.push({
      ts,
      videoId,
      title,
      channel: ch?.name?.trim() || undefined,
      channelId: channelIdOf(ch?.url),
      music: e.header === 'YouTube Music' || /music\.youtube\.com/.test(e.titleUrl ?? ''),
    })
  }
  return out
}
