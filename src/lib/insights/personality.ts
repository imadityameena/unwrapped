import type { Insights, Personality, PersonalityId } from './types'

/**
 * Picks one of 12 personalities. Each has a metric and a "strong" threshold;
 * the score is metric / threshold, so 1.0 means "clearly this". The highest
 * score wins. A personality only competes when the data it needs exists.
 *
 * Thresholds are set well above typical values so a type means something.
 */

interface Rule {
  id: PersonalityId
  name: string
  tagline: string
  /** Returns [score, reason] or null if this rule doesn't apply. */
  score: (i: Insights) => [number, string] | null
}

const pct = (x: number) => `${Math.round(x * 100)}%`

export const PERSONALITIES: Rule[] = [
  {
    id: 'night-owl',
    name: 'The Night Owl',
    tagline: 'Your best ideas (and worst decisions) happen after midnight.',
    score: (i) => (i.time.nightShare > 0 ? [i.time.nightShare / 0.15, `${pct(i.time.nightShare)} of your listening and watching happened between midnight and 5am.`] : null),
  },
  {
    id: 'early-bird',
    name: 'The Early Bird',
    tagline: 'Up before the algorithm.',
    score: (i) => (i.time.morningShare > 0 ? [i.time.morningShare / 0.25, `${pct(i.time.morningShare)} of your activity happened between 5 and 10am.`] : null),
  },
  {
    id: 'loyalist',
    name: 'The Loyalist',
    tagline: 'You found your artist and you are not letting go.',
    score: (i) => {
      const a = i.music.topArtists[0]
      if (!a || i.music.streams < 100) return null
      const share = a.plays / i.music.streams
      return [share / 0.12, `${pct(share)} of your streams were ${a.name}.`]
    },
  },
  {
    id: 'explorer',
    name: 'The Explorer',
    tagline: 'Your queue is a passport.',
    score: (i) => {
      if (i.music.streams < 200) return null
      const ratio = i.music.uniqueArtists / i.music.streams
      return [ratio / 0.2, `You played ${i.music.uniqueArtists.toLocaleString()} different artists.`]
    },
  },
  {
    id: 'skipper',
    name: 'The Skipper',
    tagline: 'Three seconds. That is all a song gets.',
    score: (i) => (i.music.skipRate !== null && i.music.streams >= 100 ? [i.music.skipRate / 0.4, `You skipped ${pct(i.music.skipRate)} of the songs you started.`] : null),
  },
  {
    id: 'repeat-offender',
    name: 'The Repeat Offender',
    tagline: 'Once is never enough.',
    score: (i) => {
      const r = i.music.onRepeat
      return r ? [r.plays / 15, `You played “${r.title}” ${r.plays} times in a single day.`] : null
    },
  },
  {
    id: 'binge-watcher',
    name: 'The Binge Watcher',
    tagline: '“Just one more video” is a lifestyle.',
    score: (i) => {
      const b = i.video.bingeDay
      return b && i.video.watches >= 100 ? [b.watches / 60, `You watched ${b.watches} videos in one day.`] : null
    },
  },
  {
    id: 'scroller',
    name: 'The Scroller',
    tagline: 'Your thumb has done a marathon.',
    score: (i) => {
      if (i.video.shorts === null || i.video.watches < 100) return null
      const share = i.video.shorts / i.video.watches
      return [share / 0.45, `${pct(share)} of your videos were a minute or shorter.`]
    },
  },
  {
    id: 'podcast-brain',
    name: 'The Podcast Brain',
    tagline: 'Why listen to songs when people can talk?',
    score: (i) => {
      if (i.music.ms <= 0 || !i.has.podcasts) return null
      const share = i.music.podcastMs / i.music.ms
      return [share / 0.35, `${pct(share)} of your listening was podcasts.`]
    },
  },
  {
    id: 'soundtracker',
    name: 'The Soundtracker',
    tagline: 'Life is better with a soundtrack.',
    score: (i) => (i.split ? [i.split.listenShare / 0.8, `${pct(i.split.listenShare)} of your time was spent listening, not watching.`] : null),
  },
  {
    id: 'rabbit-holer',
    name: 'The Rabbit-Holer',
    tagline: 'You came for one video. That was six hours ago.',
    score: (i) => (i.split ? [(1 - i.split.listenShare) / 0.7, `${pct(1 - i.split.listenShare)} of your time was spent watching.`] : null),
  },
  {
    id: 'weekend-warrior',
    name: 'The Weekend Warrior',
    tagline: 'Weekdays are for work. Weekends are for this.',
    score: (i) => (i.time.weekendShare > 0 ? [i.time.weekendShare / 0.42, `${pct(i.time.weekendShare)} of your activity happened on weekends.`] : null),
  },
]

export function pickPersonality(insights: Insights): Personality | null {
  let best: { rule: Rule; score: number; reason: string } | null = null
  for (const rule of PERSONALITIES) {
    const r = rule.score(insights)
    if (r && Number.isFinite(r[0]) && (!best || r[0] > best.score)) best = { rule, score: r[0], reason: r[1] }
  }
  if (!best) return null
  const { id, name, tagline } = best.rule
  return { id, name, tagline, reason: best.reason }
}
