const nf = new Intl.NumberFormat()

export const num = (n: number) => nf.format(Math.round(n))
export const minutes = (ms: number) => num(ms / 60_000)
export const hours = (ms: number) => num(ms / 3_600_000)
export const pct = (x: number) => `${Math.round(x * 100)}%`

export const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
export const MONTHS_SHORT = ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D']

/** 0 → "12am", 13 → "1pm" */
export function hourLabel(h: number): string {
  const suffix = h < 12 ? 'am' : 'pm'
  return `${h % 12 === 0 ? 12 : h % 12}${suffix}`
}

export function dayLabel(ts: number): string {
  return new Date(ts).toLocaleDateString(undefined, { month: 'long', day: 'numeric' })
}

/** A relatable way to say how long something is. */
export function compareDuration(ms: number): string {
  const h = ms / 3_600_000
  if (h >= 48) return `that's ${num(h / 24)} full days`
  if (h >= 16) return `that's ${num(h / 16)} flight${h >= 32 ? 's' : ''} from Mumbai to New York`
  if (h >= 2) return `that's ${num(h / 2)} movie${h >= 4 ? 's' : ''}`
  return `that's ${num(ms / 210_000)} songs`
}
