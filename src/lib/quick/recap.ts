import { SOURCE_NAMES, emptyPlatform, hasContent, mergePlatform, type QuickPlatform, type QuickRecap, type QuickSource, type ScreenshotReading } from './types'

/** Combines screenshot readings into one recap. `sources` is the platform the user confirmed for each reading. */
export function buildRecap(readings: ScreenshotReading[], sources: QuickSource[], fallbackYear: number): QuickRecap {
  const platforms: QuickRecap['platforms'] = {}
  readings.forEach((r, n) => {
    const src = sources[n]
    platforms[src] = mergePlatform(platforms[src] ?? emptyPlatform(), r)
  })
  const years = readings.map((r) => r.year).filter((y): y is number => y !== null)
  return { year: years[0] ?? fallbackYear, platforms }
}

/** Platforms with something in them, the one with more minutes first (Spotify on a tie). */
export function platformsOf(r: QuickRecap): [QuickSource, QuickPlatform][] {
  return (Object.entries(r.platforms) as [QuickSource, QuickPlatform | undefined][])
    .filter((e): e is [QuickSource, QuickPlatform] => hasContent(e[1]))
    .sort((a, b) => (b[1].minutes ?? 0) - (a[1].minutes ?? 0) || (a[0] === 'spotify' ? -1 : 1))
}

export function totalMinutes(r: QuickRecap): number {
  return platformsOf(r).reduce((sum, [, p]) => sum + (p.minutes ?? 0), 0)
}

const key = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '')

/** Artists in the top lists of both platforms. */
export function sharedArtists(r: QuickRecap): string[] {
  const s = r.platforms.spotify?.artists ?? []
  const y = new Set((r.platforms.ytmusic?.artists ?? []).map(key))
  return s.filter((a) => y.has(key(a)))
}

/** "Spotify Wrapped and YouTube Music Recap" style phrase for the platforms present. */
export function sourcesPhrase(r: QuickRecap): string {
  return platformsOf(r)
    .map(([s]) => (s === 'spotify' ? 'Spotify Wrapped' : 'YouTube Music Recap'))
    .join(' and ')
}

export const sourceName = (s: QuickSource) => SOURCE_NAMES[s]
