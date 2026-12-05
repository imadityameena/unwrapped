export interface RankItem {
  name: string
  /** Secondary line: the artist for a song, the channel for a video. */
  sub?: string
  plays: number
  ms: number
}

export type PersonalityId =
  | 'night-owl'
  | 'early-bird'
  | 'loyalist'
  | 'explorer'
  | 'skipper'
  | 'repeat-offender'
  | 'binge-watcher'
  | 'scroller'
  | 'podcast-brain'
  | 'soundtracker'
  | 'rabbit-holer'
  | 'weekend-warrior'

export interface Personality {
  id: PersonalityId
  name: string
  tagline: string
  /** Why this person got it, in their own numbers. */
  reason: string
}

export interface Insights {
  year: number
  has: {
    music: boolean
    podcasts: boolean
    video: boolean
    /** Both platforms have data this year, so cross-platform insights apply. */
    both: boolean
    /** Skip data exists (extended streaming history only). */
    skips: boolean
    /** At least some video lengths were looked up. */
    durations: boolean
  }

  music: {
    /** All listening: music, podcasts and audiobooks. */
    ms: number
    musicMs: number
    podcastMs: number
    /** Music plays of 30 s or more. */
    streams: number
    uniqueArtists: number
    uniqueTracks: number
    topArtists: RankItem[]
    topSongs: RankItem[]
    topPodcasts: RankItem[]
    /** 0..1, or null without extended history. */
    skipRate: number | null
    /** The most plays of a single song on a single day. */
    onRepeat: { title: string; artist: string; plays: number; day: number } | null
    /** Consecutive days with at least one stream. `start`/`end` are local-midnight timestamps. */
    streak: { days: number; start: number; end: number } | null
    firstSong: { title: string; artist: string; ts: number } | null
    monthlyMs: number[]
  }

  video: {
    watches: number
    uniqueVideos: number
    /** Estimated watch time (see estimateWatchMs). */
    ms: number
    /** True when some videos had no looked-up length and a default was used. */
    estimated: boolean
    /** Videos of a minute or less. Null when no lengths are known. */
    shorts: number | null
    /** Watches on YouTube Music. */
    musicWatches: number
    topCreators: RankItem[]
    /** Videos watched more than once. */
    topRewatched: RankItem[]
    /** The single day with the most videos. */
    bingeDay: { day: number; watches: number } | null
    monthlyWatches: number[]
  }

  time: {
    /** Minutes of activity (listening + watching), [weekday Mon=0][hour]. */
    heatmap: number[][]
    peakHour: number | null
    /** 0 = Monday. */
    peakWeekday: number | null
    /** Share of activity between midnight and 5am. */
    nightShare: number
    /** Share of activity between 5am and 10am. */
    morningShare: number
    weekendShare: number
  }

  /** Only when both platforms have data. */
  split: { listenMs: number; watchMs: number; listenShare: number } | null

  /** Artists that were both streamed and watched on YouTube. */
  crossover: { artist: string; streams: number; videos: number }[]

  personality: Personality | null
}
