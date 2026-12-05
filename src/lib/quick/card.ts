import { num } from '../format'
import { CARD_TYPE, cardToBlob } from '../share/cards'
import { H, MESHES, W, drawSummary, frame, loadFonts, paintGrain, type CardOptions } from '../share/draw'
import { platformsOf, sharedArtists, sourceName, totalMinutes } from './recap'
import type { QuickRecap, QuickSource } from './types'

/** One summary card for a Quick Mode recap, in the same style as the full summary card. */
export async function renderQuickCard(r: QuickRecap, opts: CardOptions = {}): Promise<File> {
  await loadFonts()
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')!
  ctx.textBaseline = 'alphabetic'

  const platforms = platformsOf(r)
  const both = platforms.length > 1
  // With two apps, name the app; "Top artists · YouTube Music" is too long for a half-width panel.
  const short = (s: QuickSource) => (s === 'spotify' ? sourceName(s) : 'YT Music')

  const lists: { label: string; items: string[] }[] = []
  for (const [src, p] of platforms) {
    if (p.artists.length) lists.push({ label: both ? `${short(src)} artists` : 'Top artists', items: p.artists })
    if (p.songs.length) lists.push({ label: both ? `${short(src)} songs` : 'Top songs', items: p.songs.map((s) => s.title) })
  }

  const minutes = totalMinutes(r)
  const genre = platforms.map(([, p]) => p.genre).find(Boolean)
  const stats = [
    minutes > 0 && { label: both && platforms.every(([, p]) => p.minutes) ? 'Total minutes' : 'Minutes', value: num(minutes) },
    genre && { label: 'Top genre', value: genre },
  ].filter((s): s is { label: string; value: string } => Boolean(s))

  const shared = sharedArtists(r)
  const highlight = both ? { label: 'On both apps', text: shared.length ? shared.slice(0, 3).join(', ') : 'Zero overlap.' } : undefined

  const fg = frame(ctx, MESHES.night, false, r.year, opts)
  drawSummary(ctx, fg, { year: r.year, lists, stats, highlight })
  paintGrain(ctx)
  const blob = await cardToBlob(canvas)
  return new File([blob], `unwrapped-${r.year}-quick.jpg`, { type: CARD_TYPE })
}
