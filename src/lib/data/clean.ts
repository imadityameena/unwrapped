import { STREAM_MIN_MS, type Listen, type Watch, type YearSummary } from './types'

/**
 * Removes duplicate listens and, when extended history is present, drops the
 * account-data records it already covers. Account data repeats the last year of
 * extended history at minute precision, so mixing them would double-count.
 */
export function cleanListens(listens: Listen[]): { items: Listen[]; duplicates: number; overlap: number } {
  let overlap = 0
  let items = listens

  const extended = listens.filter((l) => l.src === 'extended')
  if (extended.length > 0) {
    let min = Infinity
    let max = -Infinity
    for (const l of extended) {
      if (l.ts < min) min = l.ts
      if (l.ts > max) max = l.ts
    }
    // Account-data timestamps are truncated to the minute; allow that slack.
    min -= 60_000
    max += 60_000
    items = listens.filter((l) => {
      const covered = l.src === 'account' && l.ts >= min && l.ts <= max
      if (covered) overlap++
      return !covered
    })
  }

  const seen = new Set<string>()
  const unique: Listen[] = []
  for (const l of items) {
    const key = `${l.ts}|${l.ms}|${l.kind}|${l.uri ?? l.title + '\u0000' + l.artist}`
    if (seen.has(key)) continue
    seen.add(key)
    unique.push(l)
  }
  unique.sort((a, b) => a.ts - b.ts)
  return { items: unique, duplicates: items.length - unique.length, overlap }
}

/** Removes duplicate watches (the same export uploaded twice, zip + loose file, …). */
export function cleanWatches(watches: Watch[]): { items: Watch[]; duplicates: number } {
  const seen = new Set<string>()
  const unique: Watch[] = []
  for (const w of watches) {
    const key = `${w.ts}|${w.videoId}`
    if (seen.has(key)) continue
    seen.add(key)
    unique.push(w)
  }
  unique.sort((a, b) => a.ts - b.ts)
  return { items: unique, duplicates: watches.length - unique.length }
}

/** Per-year totals in the viewer's local time zone, newest year first. */
export function summarizeYears(listens: Listen[], watches: Watch[]): YearSummary[] {
  const years = new Map<number, YearSummary>()
  const get = (ts: number) => {
    const year = new Date(ts).getFullYear()
    let y = years.get(year)
    if (!y) years.set(year, (y = { year, streams: 0, listenMs: 0, watches: 0 }))
    return y
  }
  for (const l of listens) {
    const y = get(l.ts)
    y.listenMs += l.ms
    if (l.kind === 'music' && l.ms >= STREAM_MIN_MS) y.streams++
  }
  for (const w of watches) get(w.ts).watches++
  return [...years.values()].sort((a, b) => b.year - a.year)
}
