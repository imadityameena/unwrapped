import { STREAM_MIN_MS, type Dataset, type Listen, type VideoInfo, type Watch } from '../data/types'
import { pickPersonality } from './personality'
import type { Insights, RankItem } from './types'

/**
 * Turns a dataset into the insights for one year. Pure and synchronous.
 *
 * Everything time-of-day related uses the viewer's local time zone: the
 * exports are in UTC, but "you listen at 11pm" should mean the viewer's 11pm.
 */

const DAY = 86_400_000
/** Assumed length of a video whose length we couldn't look up. */
export const DEFAULT_VIDEO_MS = 6 * 60_000
/** Videos of this length or shorter count as Shorts. */
const SHORT_MAX_S = 60

/** Local calendar day number (days since epoch in local time). Consecutive days differ by exactly 1. */
export function localDay(ts: number): number {
  const offset = new Date(ts).getTimezoneOffset() * 60_000
  return Math.floor((ts - offset) / DAY)
}

/** Local midnight timestamp for a localDay() number. */
export function dayStart(day: number): number {
  const approx = day * DAY
  return approx + new Date(approx).getTimezoneOffset() * 60_000
}

/** Monday = 0 … Sunday = 6 */
const weekday = (d: Date) => (d.getDay() + 6) % 7

function top<T>(map: Map<string, T>, score: (v: T) => number, n: number): T[] {
  return [...map.values()].sort((a, b) => score(b) - score(a)).slice(0, n)
}

/**
 * Watch time per video: its length, but never more than the time until the
 * next video started (you can't watch two at once). Unknown lengths use a
 * default. Watches must be sorted by time.
 */
export function estimateWatchMs(watches: Watch[], videos: Record<string, VideoInfo>): { each: number[]; estimated: boolean } {
  let estimated = false
  const each = watches.map((w, i) => {
    const gap = i + 1 < watches.length ? watches[i + 1].ts - w.ts : Infinity
    const info = videos[w.videoId]
    const len = info?.available && info.duration > 0 ? info.duration * 1000 : null
    if (len === null) estimated = true
    return Math.max(0, Math.min(len ?? DEFAULT_VIDEO_MS, gap))
  })
  return { each, estimated }
}

/** "Artist - Topic" and "ArtistVEVO" are YouTube's auto-made music channels. */
export function normalizeArtist(name: string): string {
  return name
    .replace(/\s*-\s*topic$/i, '')
    .replace(/vevo$/i, '')
    .trim()
    .toLowerCase()
}

export function computeInsights(dataset: Dataset, year: number): Insights {
  const start = new Date(year, 0, 1).getTime()
  const end = new Date(year + 1, 0, 1).getTime()
  const inYear = (ts: number) => ts >= start && ts < end

  const listens = dataset.listens.filter((l) => inYear(l.ts))
  // Estimate on the full history so the last video of the year still sees the next one.
  const allEst = estimateWatchMs(dataset.watches, dataset.videos)
  const watchIdx: number[] = []
  dataset.watches.forEach((w, i) => inYear(w.ts) && watchIdx.push(i))
  const watches = watchIdx.map((i) => dataset.watches[i])
  const watchMs = watchIdx.map((i) => allEst.each[i])

  const heatmap = Array.from({ length: 7 }, () => new Array<number>(24).fill(0))
  const addHeat = (ts: number, ms: number) => {
    const d = new Date(ts)
    heatmap[weekday(d)][d.getHours()] += ms / 60_000
  }

  // ---------- Music ----------
  const artists = new Map<string, RankItem>()
  const songs = new Map<string, RankItem>()
  const shows = new Map<string, RankItem>()
  const songDay = new Map<string, number>()
  const streamDays = new Set<number>()
  const monthlyMs = new Array<number>(12).fill(0)
  let ms = 0
  let musicMs = 0
  let podcastMs = 0
  let streams = 0
  let skippable = 0
  let skipped = 0
  let onRepeat: Insights['music']['onRepeat'] = null
  let firstSong: Insights['music']['firstSong'] = null

  for (const l of listens) {
    ms += l.ms
    // Spotify stamps the end of playback; place the play where it started.
    const startTs = l.ts - l.ms
    addHeat(startTs, l.ms)
    monthlyMs[new Date(l.ts).getMonth()] += l.ms

    if (l.kind === 'podcast') {
      podcastMs += l.ms
      bump(shows, l.artist, l.artist, undefined, l)
      continue
    }
    if (l.kind !== 'music') continue
    musicMs += l.ms

    if (l.src === 'extended') {
      skippable++
      if (l.skipped || (l.ms < STREAM_MIN_MS && l.reasonEnd === 'fwdbtn')) skipped++
    }

    const songKey = `${l.title}\u0000${l.artist}`
    const artist = bump(artists, l.artist, l.artist, undefined, l)
    const song = bump(songs, songKey, l.title, l.artist, l)
    if (l.ms < STREAM_MIN_MS) {
      // Short plays add listening time but don't count as plays.
      artist.plays--
      song.plays--
      continue
    }
    streams++
    const day = localDay(l.ts)
    streamDays.add(day)
    if (!firstSong) firstSong = { title: l.title, artist: l.artist, ts: l.ts }

    const dayKey = `${songKey}\u0000${day}`
    const n = (songDay.get(dayKey) ?? 0) + 1
    songDay.set(dayKey, n)
    if (!onRepeat || n > onRepeat.plays) onRepeat = { title: l.title, artist: l.artist, plays: n, day: dayStart(day) }
  }

  // ---------- Video ----------
  const creators = new Map<string, RankItem>()
  const videosSeen = new Map<string, RankItem>()
  const videoDays = new Map<number, number>()
  const monthlyWatches = new Array<number>(12).fill(0)
  let videoMs = 0
  let shorts = 0
  let musicWatches = 0
  let hasDurations = false
  let anyUnknown = false

  watches.forEach((w, i) => {
    const est = watchMs[i]
    videoMs += est
    addHeat(w.ts, est)
    monthlyWatches[new Date(w.ts).getMonth()]++
    if (w.music) musicWatches++

    const info = dataset.videos[w.videoId]
    if (info?.available && info.duration > 0) {
      hasDurations = true
      if (info.duration <= SHORT_MAX_S) shorts++
    } else anyUnknown = true

    const channel = w.channel ?? info?.channel
    if (channel) bump(creators, w.channelId ?? channel, channel, undefined, { ms: est })
    const title = w.title || info?.title || 'Untitled video'
    bump(videosSeen, w.videoId, title, channel, { ms: est })

    const day = localDay(w.ts)
    videoDays.set(day, (videoDays.get(day) ?? 0) + 1)
  })

  let bingeDay: Insights['video']['bingeDay'] = null
  for (const [day, n] of videoDays) if (!bingeDay || n > bingeDay.watches) bingeDay = { day: dayStart(day), watches: n }

  // ---------- Time ----------
  let total = 0
  let night = 0
  let morning = 0
  let weekend = 0
  let peakHour: number | null = null
  let peakWeekday: number | null = null
  const hourTotals = new Array<number>(24).fill(0)
  heatmap.forEach((row, d) =>
    row.forEach((m, h) => {
      total += m
      hourTotals[h] += m
      if (h < 5) night += m
      else if (h < 10) morning += m
      if (d >= 5) weekend += m
    }),
  )
  if (total > 0) {
    peakHour = hourTotals.indexOf(Math.max(...hourTotals))
    const dayTotals = heatmap.map((row) => row.reduce((a, b) => a + b, 0))
    peakWeekday = dayTotals.indexOf(Math.max(...dayTotals))
  }

  // ---------- Cross-platform ----------
  const hasMusic = streams > 0
  const hasVideo = watches.length > 0
  const both = ms > 0 && hasVideo

  const crossover: Insights['crossover'] = []
  if (hasMusic && hasVideo) {
    const byName = new Map<string, number>()
    for (const c of creators.values()) {
      const k = normalizeArtist(c.name)
      byName.set(k, (byName.get(k) ?? 0) + c.plays)
    }
    for (const a of top(artists, (a) => a.plays, 50)) {
      const v = byName.get(normalizeArtist(a.name))
      if (v) crossover.push({ artist: a.name, streams: a.plays, videos: v })
    }
    crossover.sort((a, b) => b.streams + b.videos - (a.streams + a.videos))
    crossover.splice(5)
  }

  const insights: Insights = {
    year,
    has: {
      music: hasMusic,
      podcasts: podcastMs > 0,
      video: hasVideo,
      both,
      skips: skippable > 0,
      durations: hasDurations,
    },
    music: {
      ms,
      musicMs,
      podcastMs,
      streams,
      uniqueArtists: [...artists.values()].filter((a) => a.plays > 0).length,
      uniqueTracks: [...songs.values()].filter((s) => s.plays > 0).length,
      topArtists: top(artists, (a) => a.ms, 10),
      topSongs: top(songs, (s) => s.plays * 1e9 + s.ms, 10).filter((s) => s.plays > 0),
      topPodcasts: top(shows, (s) => s.ms, 5),
      skipRate: skippable > 0 ? skipped / skippable : null,
      onRepeat,
      streak: longestStreak(streamDays),
      firstSong,
      monthlyMs,
    },
    video: {
      watches: watches.length,
      uniqueVideos: videosSeen.size,
      ms: videoMs,
      estimated: anyUnknown,
      shorts: hasDurations ? shorts : null,
      musicWatches,
      topCreators: top(creators, (c) => c.plays * 1e9 + c.ms, 10),
      topRewatched: top(videosSeen, (v) => v.plays * 1e9 + v.ms, 5).filter((v) => v.plays > 1),
      bingeDay,
      monthlyWatches,
    },
    time: {
      heatmap,
      peakHour,
      peakWeekday,
      nightShare: total ? night / total : 0,
      morningShare: total ? morning / total : 0,
      weekendShare: total ? weekend / total : 0,
    },
    split: both ? { listenMs: ms, watchMs: videoMs, listenShare: ms / (ms + videoMs) } : null,
    crossover,
    personality: null,
  }
  insights.personality = pickPersonality(insights)
  return insights
}

function bump(map: Map<string, RankItem>, key: string, name: string, sub: string | undefined, l: Pick<Listen, 'ms'>): RankItem {
  let item = map.get(key)
  if (!item) map.set(key, (item = { name, sub, plays: 0, ms: 0 }))
  item.plays++
  item.ms += l.ms
  return item
}

function longestStreak(days: Set<number>): Insights['music']['streak'] {
  if (days.size === 0) return null
  const sorted = [...days].sort((a, b) => a - b)
  let best = { days: 1, start: sorted[0], end: sorted[0] }
  let runStart = sorted[0]
  for (let i = 1; i < sorted.length; i++) {
    if (sorted[i] !== sorted[i - 1] + 1) runStart = sorted[i]
    const len = sorted[i] - runStart + 1
    if (len > best.days) best = { days: len, start: runStart, end: sorted[i] }
  }
  return { days: best.days, start: dayStart(best.start), end: dayStart(best.end) }
}
