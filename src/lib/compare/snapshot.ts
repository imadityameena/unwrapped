import type { Insights } from '../insights/types'
import { platformsOf, totalMinutes } from '../quick/recap'
import type { QuickRecap } from '../quick/types'

/**
 * "Compare with a friend". An invite link carries a tiny snapshot of someone's year
 * (top 5 artists and songs, minutes, genre, an optional first name) in the URL
 * fragment (#...), which browsers never send to a server. The friend makes their own
 * recap, and both are compared on their device.
 */
export interface Snapshot {
  v: 1
  name?: string
  year: number
  artists: string[]
  songs: string[]
  minutes: number | null
  genre: string | null
}

const MAX = 5

export function fromInsights(i: Insights): Snapshot {
  return {
    v: 1,
    year: i.year,
    artists: i.music.topArtists.slice(0, MAX).map((a) => a.name),
    songs: i.music.topSongs.slice(0, MAX).map((s) => s.name),
    minutes: i.music.ms > 0 ? Math.round(i.music.ms / 60_000) : null,
    genre: null,
  }
}

export function fromQuick(r: QuickRecap): Snapshot {
  const ps = platformsOf(r).map(([, p]) => p)
  const unique = (xs: string[]) => [...new Map(xs.map((x) => [key(x), x])).values()].slice(0, MAX)
  return {
    v: 1,
    year: r.year,
    artists: unique(ps.flatMap((p) => p.artists)),
    songs: unique(ps.flatMap((p) => p.songs.map((s) => s.title))),
    minutes: totalMinutes(r) || null,
    genre: ps.map((p) => p.genre).find(Boolean) ?? null,
  }
}

/* ---------- Link encoding ---------- */

const toB64 = (s: string) => btoa(String.fromCharCode(...new TextEncoder().encode(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
const fromB64 = (s: string) => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0)))

export function inviteUrl(s: Snapshot): string {
  return `${location.origin}/compare#${toB64(JSON.stringify(s))}`
}

/** Reads and checks a snapshot from a link fragment; anything malformed is ignored. */
export function decode(hash: string): Snapshot | null {
  try {
    const raw = JSON.parse(fromB64(hash.replace(/^#/, '')))
    const strs = (x: unknown) => (Array.isArray(x) ? x.filter((y): y is string => typeof y === 'string').map((y) => y.slice(0, 80)).slice(0, MAX) : [])
    if (raw?.v !== 1 || typeof raw.year !== 'number') return null
    return {
      v: 1,
      name: typeof raw.name === 'string' && raw.name.trim() ? raw.name.trim().slice(0, 24) : undefined,
      year: raw.year,
      artists: strs(raw.artists),
      songs: strs(raw.songs),
      minutes: typeof raw.minutes === 'number' && raw.minutes > 0 ? Math.min(Math.round(raw.minutes), 525_600) : null,
      genre: typeof raw.genre === 'string' && raw.genre.trim() ? raw.genre.trim().slice(0, 40) : null,
    }
  } catch {
    return null
  }
}

/* ---------- A friend's invite, kept while they make their own recap ---------- */

const PENDING = 'unwrapped.invite'

export function keepInvite(s: Snapshot) {
  try {
    sessionStorage.setItem(PENDING, JSON.stringify(s))
  } catch {
    /* private mode: the link still works, it just isn't remembered */
  }
}

export function pendingInvite(): Snapshot | null {
  try {
    const raw = sessionStorage.getItem(PENDING)
    return raw ? decode(toB64(raw)) : null
  } catch {
    return null
  }
}

/* ---------- Comparing ---------- */

const key = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '')

export interface Match {
  score: number
  verdict: string
  sharedArtists: string[]
  sharedSongs: string[]
  sameGenre: boolean
  /** A playful line about the two. */
  roast: string
}

const VERDICTS: [number, string][] = [
  [85, 'Musical soulmates'],
  [65, 'Same wavelength'],
  [45, 'Good aux-sharing potential'],
  [25, 'Opposites attract'],
  [0, 'Never share an aux cord'],
]

/** Overlap of two top-5 lists, where a shared #1 counts more than a shared #5. */
function overlap(a: string[], b: string[]): number {
  const rank = new Map(b.map((x, n) => [key(x), n]))
  let got = 0
  let best = 0
  a.forEach((x, n) => {
    const w = 1 - n * 0.12
    best += w
    const m = rank.get(key(x))
    if (m !== undefined) got += w * (1 - Math.abs(n - m) * 0.08)
  })
  return best ? got / best : 0
}

export function compare(me: Snapshot, them: Snapshot): Match {
  const theirKeys = (xs: string[]) => new Set(xs.map(key))
  const ta = theirKeys(them.artists)
  const ts = theirKeys(them.songs)
  const sharedArtists = me.artists.filter((a) => ta.has(key(a)))
  const sharedSongs = me.songs.filter((s) => ts.has(key(s)))
  const sameGenre = !!me.genre && !!them.genre && key(me.genre) === key(them.genre)

  const artistSim = (overlap(me.artists, them.artists) + overlap(them.artists, me.artists)) / 2
  const songSim = (overlap(me.songs, them.songs) + overlap(them.songs, me.songs)) / 2
  const minuteSim = me.minutes && them.minutes ? Math.min(me.minutes, them.minutes) / Math.max(me.minutes, them.minutes) : 0.5
  const genreSim = me.genre && them.genre ? (sameGenre ? 1 : 0) : 0.4
  // Taste counts most. A floor keeps total strangers from scoring a flat zero.
  const raw = 0.45 * artistSim + 0.25 * songSim + 0.12 * genreSim + 0.18 * minuteSim
  const score = Math.round(Math.min(99, 8 + raw * 100))

  const verdict = VERDICTS.find(([min]) => score >= min)![1]
  const theirName = them.name ?? 'They'
  let roast: string
  if (sharedArtists[0] && key(sharedArtists[0]) === key(them.artists[0] ?? '') && key(sharedArtists[0]) === key(me.artists[0] ?? '')) roast = `Same #1 artist: ${sharedArtists[0]}. Suspicious.`
  else if (sharedSongs.length >= 2) roast = `${sharedSongs.length} of the same top songs. Start a playlist together.`
  else if (me.minutes && them.minutes && Math.max(me.minutes, them.minutes) > 1.5 * Math.min(me.minutes, them.minutes)) {
    const diff = Math.abs(me.minutes - them.minutes).toLocaleString('en-US')
    roast = me.minutes > them.minutes ? `You out-listened ${theirName === 'They' ? 'them' : theirName} by ${diff} minutes.` : `${theirName} out-listened you by ${diff} minutes.`
  } else if (!sharedArtists.length && !sharedSongs.length) roast = 'Zero overlap. Swap playlists immediately.'
  else roast = `Both of you love ${sharedArtists[0] ?? sharedSongs[0]}.`
  return { score, verdict, sharedArtists, sharedSongs, sameGenre, roast }
}
