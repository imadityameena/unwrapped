import type { ShareOption } from '../../components/share/ShareSheet'
import type { Insights } from '../insights/types'
import { renderQuickCard } from '../quick/card'
import type { QuickRecap } from '../quick/types'
import { captionFor, quickCaption } from './captions'
import { CARD_TYPE, availableCards, cardFileName, cardToBlob, renderCard, type CardId } from './cards'

/** Every card a year has, ready for the share panel. */
export function cardOptions(i: Insights, demo: boolean): ShareOption[] {
  return availableCards(i).map((c) => ({
    id: c.id,
    title: c.title,
    text: captionFor(c.id, i),
    make: async (style) => new File([await cardToBlob(await renderCard(c.id, i, { demo, host: location.host, style }))], cardFileName(c.id, i.year), { type: CARD_TYPE }),
  }))
}

export function quickOptions(r: QuickRecap): ShareOption[] {
  return [{ id: 'quick', title: 'Your recap', text: quickCaption(r), make: (style) => renderQuickCard(r, { host: location.host, style }) }]
}

/** The card that best matches each story slide. Slides without their own card share the summary. */
const SLIDE_CARD: Partial<Record<string, CardId>> = {
  minutes: 'minutes',
  time: 'minutes',
  'top-artist': 'artists',
  'top-artists': 'artists',
  'top-songs': 'songs',
  'on-repeat': 'songs',
  videos: 'videos',
  binge: 'videos',
  creators: 'creators',
  personality: 'personality',
}

export function cardForSlide(slideId: string, options: ShareOption[]): string {
  const want = SLIDE_CARD[slideId]
  return options.some((o) => o.id === want) ? want! : 'summary'
}
