import { num } from '../format'
import type { Insights } from '../insights/types'
import { platformsOf, totalMinutes } from '../quick/recap'
import type { QuickRecap } from '../quick/types'
import type { CardId } from './cards'

/** "A, B and C" */
const list = (names: string[]) => (names.length < 2 ? (names[0] ?? '') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`)
const top3 = (items: { name: string }[]) => list(items.slice(0, 3).map((x) => x.name))

/** Post text that goes with a card. The site link is added by the share step. */
export function captionFor(id: CardId, i: Insights): string {
  const y = i.year
  const mins = i.music.ms / 60_000
  switch (id) {
    case 'minutes':
      return `${num(mins)} minutes of music in ${y} 🎧 My year, unwrapped.`
    case 'artists':
      return `My top artists of ${y}: ${top3(i.music.topArtists)} 🎧`
    case 'songs':
      return `My most-played songs of ${y}: ${top3(i.music.topSongs)} 🔁`
    case 'personality':
      return i.personality ? `My ${y} personality: ${i.personality.name}. ${i.personality.tagline}` : `My ${y}, unwrapped.`
    case 'videos':
      return `${num(i.video.watches)} videos watched in ${y} 📺 My year, unwrapped.`
    case 'creators':
      return `My most-watched creators of ${y}: ${top3(i.video.topCreators)} 📺`
    case 'summary': {
      const bits = [
        mins > 0 && `${num(mins)} minutes of music`,
        i.music.topArtists[0] && `top artist ${i.music.topArtists[0].name}`,
        i.video.watches > 0 && `${num(i.video.watches)} videos`,
      ].filter(Boolean)
      return `My ${y}, unwrapped ✨ ${bits.join(', ')}.`.replace(' .', '.')
    }
  }
}

export function quickCaption(r: QuickRecap): string {
  const mins = totalMinutes(r)
  const artist = platformsOf(r).find(([, p]) => p.artists.length)?.[1].artists[0]
  const bits = [mins > 0 && `${num(mins)} minutes of music`, artist && `top artist ${artist}`].filter(Boolean)
  return bits.length ? `My ${r.year}, unwrapped ✨ ${bits.join(', ')}.` : `My ${r.year}, unwrapped ✨`
}

/**
 * The link shared with every post: the home page, so friends can make their own.
 * The tag only says which app it was shared to (shown in Vercel Analytics), never anything about the person.
 */
export const shareUrl = (app?: string) => (app ? `${location.origin}/?utm_source=${app}&utm_medium=share` : location.origin)
