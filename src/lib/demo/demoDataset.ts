import { summarizeYears } from '../data/clean'
import type { Dataset, Listen, VideoInfo, Watch } from '../data/types'

/**
 * A made-up year of listening and watching, generated in the browser for
 * "Try with sample data". Every artist, song, show and channel is fictional.
 * Seeded, so it is the same every time.
 */

function rng(seed: number) {
  return () => {
    seed |= 0
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const ARTISTS = [
  'Lunar Static', 'The Velvet Hours', 'Kiri & the Comets', 'Paper Planets', 'Mira Sol', 'Glass Animals Club',
  'Northbound Kids', 'Saffron Skies', 'Okapi Okay', 'Hollow Hearts', 'DJ Marigold', 'The Late Trains',
  'Neon Monsoon', 'Juniper Fox', 'Tidal Choir', 'Analog Ghosts', 'Rhea & Rumi', 'Cactus Disco',
  'Little Lighthouse', 'Moth & Moon', 'Sundial', 'Echo Park Avenue', 'Ivory Coastline', 'Pastel Riot',
  'Ghost Orchard', 'The Quiet Loud', 'Kavya Rao', 'Bloom Theory', 'Wild Signals', 'Static Saints',
]
const WORDS = [
  'Neon', 'Lullaby', 'Slow', 'Burn', 'Summer', 'Static', 'Hearts', 'Midnight', 'Drive', 'Paper', 'Moon', 'Gold',
  'Rain', 'Echo', 'City', 'Lights', 'Ocean', 'Fever', 'Dream', 'Velvet', 'Sky', 'Ghost', 'Runaway', 'Honey',
  'Satellite', 'Bloom', 'Wildfire', 'Mirror', 'Sugar', 'Comet', 'Tides', 'Afterglow', 'Kaleidoscope', 'Signal',
]
const SHOWS = ['Overthinking Out Loud', 'The Daily Byte', 'Small Talk, Big Ideas']
const CHANNELS = [
  'Byte Kitchen', 'Orbit Explained', 'Late Night Lofi', 'Pixel Pantry', 'Street Food Atlas', 'Tiny Desk Diaries',
  'Ctrl Alt Create', 'The Gym Notebook', 'Wanderlust Weekly', 'Retro Rewind', 'Mindful Minutes', 'Plot Twist Club',
  'Budget Bites', 'Code with Kai', 'Science Snacks', 'Fit in Five', 'Comedy Cartel', 'Cinema Corner',
  'Gadget Garage', 'History Hustle', 'Lunar Static - Topic', 'The Velvet Hours', 'Mira Sol VEVO',
]

/** Hour-of-day weights: quiet nights, a commute bump, busy evenings, a late-night tail. */
const HOUR_W = [3, 2, 1, 0.5, 0.3, 0.3, 1, 3, 5, 4, 3, 3, 4, 4, 3, 3, 4, 6, 8, 9, 10, 10, 9, 6]

export function makeDemoDataset(year = new Date().getFullYear()): Dataset {
  const r = rng(2026)
  const pick = <T,>(xs: T[]) => xs[Math.floor(r() * xs.length)]
  // Inverse-CDF sampling over 1/k^s weights; cumulative tables cached per (n, s).
  const cdfs = new Map<string, number[]>()
  const zipf = (n: number, s = 1.1) => {
    const key = `${n}|${s}`
    let cdf = cdfs.get(key)
    if (!cdf) {
      let acc = 0
      cdf = Array.from({ length: n }, (_, k) => (acc += 1 / (k + 1) ** s))
      cdfs.set(key, cdf)
    }
    const x = r() * cdf[n - 1]
    let lo = 0
    let hi = n - 1
    while (lo < hi) {
      const mid = (lo + hi) >> 1
      if (cdf[mid] < x) lo = mid + 1
      else hi = mid
    }
    return lo
  }
  const hour = () => {
    const total = HOUR_W.reduce((a, b) => a + b, 0)
    let x = r() * total
    for (let h = 0; h < 24; h++) if ((x -= HOUR_W[h]) <= 0) return h
    return 23
  }

  const catalog = ARTISTS.map(() =>
    Array.from({ length: 6 + Math.floor(r() * 7) }, () => ({
      title: `${pick(WORDS)} ${pick(WORDS)}`,
      ms: 150_000 + Math.floor(r() * 110_000),
    })),
  )
  catalog[0][0] = { title: 'Neon Lullaby', ms: 214_000 }

  const start = new Date(year, 0, 1).getTime()
  const end = Math.min(new Date(year + 1, 0, 1).getTime(), Date.now())
  const days = Math.floor((end - start) / 86_400_000)

  const listens: Listen[] = []
  const watches: Watch[] = []
  const videos: Record<string, VideoInfo> = {}
  const videoPool: { id: string; channel: string; title: string; duration: number }[] = []
  for (let i = 0; i < 1200; i++) {
    const short = r() < 0.3
    const id = ('demo' + i.toString(36)).padEnd(11, '_')
    const channel = CHANNELS[zipf(CHANNELS.length, 0.9)]
    const duration = short ? 15 + Math.floor(r() * 45) : 180 + Math.floor(r() * 1300)
    const title = `${pick(WORDS)} ${pick(WORDS)}${short ? ' #shorts' : ''}`
    videoPool.push({ id, channel, title, duration })
    videos[id] = { id, duration, title, channel, available: true }
  }

  for (let d = 0; d < days; d++) {
    const dayStart = new Date(year, 0, 1 + d).getTime()
    const weekend = [0, 6].includes(new Date(dayStart).getDay())

    // Listening sessions
    if (r() < 0.92) {
      const sessions = 1 + Math.floor(r() * 3)
      for (let s = 0; s < sessions; s++) {
        let t = dayStart + hour() * 3_600_000 + Math.floor(r() * 3_600_000)
        const tracks = 5 + Math.floor(r() * 20)
        for (let k = 0; k < tracks; k++) {
          const a = zipf(ARTISTS.length)
          const song = catalog[a][zipf(catalog[a].length, 0.8)]
          const skip = r() < 0.18
          const ms = skip ? 4_000 + Math.floor(r() * 20_000) : song.ms
          t += ms
          listens.push({ ts: t, ms, kind: 'music', title: song.title, artist: ARTISTS[a], skipped: skip, shuffle: r() < 0.5, reasonEnd: skip ? 'fwdbtn' : 'trackdone', src: 'extended' })
          t += 2_000
        }
      }
    }

    // A podcast a few times a week: on the commute or in the evening
    if (!weekend && r() < 0.45) {
      const ms = 1_500_000 + Math.floor(r() * 2_000_000)
      const show = SHOWS[zipf(SHOWS.length)]
      listens.push({ ts: dayStart + pick([8, 18, 22]) * 3_600_000 + ms, ms, kind: 'podcast', title: `Episode ${d}`, artist: show, src: 'extended' })
    }

    // Watching sessions, bigger on weekends
    const count = Math.floor(r() * (weekend ? 30 : 16))
    let t = dayStart + Math.max(hour(), 12) * 3_600_000
    for (let k = 0; k < count; k++) {
      const v = videoPool[zipf(videoPool.length, 0.6)]
      watches.push({ ts: t, videoId: v.id, title: v.title, channel: v.channel, music: false })
      t += Math.min(v.duration * 1000, 240_000 + r() * 600_000) + 20_000
    }
  }

  // One unforgettable day in March
  const obsessed = new Date(year, 2, 14, 21).getTime()
  for (let k = 0; k < 23; k++) {
    listens.push({ ts: obsessed + k * 220_000, ms: 214_000, kind: 'music', title: 'Neon Lullaby', artist: 'Lunar Static', src: 'extended' })
  }

  listens.sort((a, b) => a.ts - b.ts)
  watches.sort((a, b) => a.ts - b.ts)

  return {
    version: 1,
    demo: true,
    createdAt: Date.now(),
    listens,
    watches,
    videos,
    years: summarizeYears(listens, watches),
    report: {
      spotify: { raw: listens.length, kept: listens.length, noMetadata: 0, zeroPlay: 0, duplicates: 0, overlap: 0 },
      youtube: { raw: watches.length, kept: watches.length, ads: 0, removed: 0, duplicates: 0, other: 0 },
    },
    enrichment: { state: 'done', looked: videoPool.length, total: videoPool.length },
  }
}
