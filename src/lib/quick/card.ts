import { num } from '../format'
import { CARD_TYPE, cardToBlob } from '../share/cards'
import { H, MESHES, THEMES, W, drawSummary, frame, loadFonts, paintGrain, styleOf, type CardOptions, type Theme } from '../share/draw'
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

  // Each app in its own colors: Spotify green, YouTube Music red.
  // A theme picked when sharing colors every panel the same way.
  const picked = styleOf(opts.style)?.panel
  const themeOf = (s: QuickSource): Theme => picked ?? (s === 'spotify' ? THEMES.spotify : THEMES.youtube)
  const lists: { label: string; items: string[]; theme: Theme }[] = []
  for (const [src, p] of platforms) {
    if (p.artists.length) lists.push({ label: both ? `${short(src)} artists` : 'Top artists', items: p.artists, theme: themeOf(src) })
    if (p.songs.length) lists.push({ label: both ? `${short(src)} songs` : 'Top songs', items: p.songs.map((s) => s.title), theme: themeOf(src) })
  }

  const minutes = totalMinutes(r)
  // Combined minutes take both apps' colors.
  const minutesTheme: Theme | undefined = picked ?? (both ? { from: THEMES.spotify.from, to: THEMES.youtube.from, text: '#ffd9a8' } : platforms[0] && themeOf(platforms[0][0]))
  const genre = platforms.map(([, p]) => p.genre).find(Boolean)
  const stats = [
    minutes > 0 && { label: both && platforms.every(([, p]) => p.minutes) ? 'Total minutes' : 'Minutes', value: num(minutes), theme: minutesTheme },
    genre && { label: 'Top genre', value: genre, theme: platforms.find(([, p]) => p.genre) && themeOf(platforms.find(([, p]) => p.genre)![0]) },
  ].filter((s): s is { label: string; value: string; theme: Theme | undefined } => Boolean(s))

  const shared = sharedArtists(r)
  // One app leaves room for its #1 artist, in script.
  const top = platforms[0]?.[1].artists[0]
  const highlight = both
    ? { label: 'On both apps', text: shared.length ? shared.slice(0, 3).join(', ') : 'Zero overlap.' }
    : top
      ? { label: 'Artist of the year', text: top, theme: themeOf(platforms[0][0]) }
      : undefined

  const mesh = both ? MESHES.duo : platforms[0]?.[0] === 'spotify' ? MESHES.spotify : platforms.length ? MESHES.youtube : MESHES.night
  const fg = frame(ctx, mesh, false, r.year, opts)
  drawSummary(ctx, fg, { year: r.year, lists, stats, highlight })
  paintGrain(ctx)
  const blob = await cardToBlob(canvas)
  return new File([blob], `unwrapped-${r.year}-quick.jpg`, { type: CARD_TYPE })
}
