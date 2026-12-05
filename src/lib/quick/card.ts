import { num } from '../format'
import { CARD_TYPE, cardToBlob } from '../share/cards'
import { CONTENT, COLORS, FONT, H, MESHES, PAD, W, ellipsize, eyebrow, fitFont, frame, loadFonts, paintGrain, panel, setFont, signature, sparkle, type CardOptions } from '../share/draw'
import { platformsOf, sharedArtists, sourceName, totalMinutes } from './recap'
import type { QuickRecap, QuickSource } from './types'

interface List {
  label: string
  items: string[]
}

/** One summary card for a Quick Mode recap, in the same style as the full cards. */
export async function renderQuickCard(r: QuickRecap, opts: CardOptions = {}): Promise<File> {
  await loadFonts()
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')!
  ctx.textBaseline = 'alphabetic'

  const fg = frame(ctx, MESHES.night, false, r.year, opts)
  sparkle(ctx, W - 170, 330, 50, COLORS.lilac, 0.9)

  const platforms = platformsOf(r)
  const both = platforms.length > 1
  const short = (s: QuickSource) => (s === 'spotify' ? sourceName(s) : 'YT Music')

  ctx.fillStyle = fg
  setFont(ctx, 700, 150, FONT.display, -4)
  ctx.fillText(`My ${r.year}`, PAD, 390)
  setFont(ctx, 400, 120, FONT.script)
  ctx.fillStyle = signature(ctx, PAD, 520)
  ctx.fillText('unwrapped.', PAD + 6, 520)

  const lists: List[] = []
  for (const [src, p] of platforms) {
    // With two apps, name the app; "Top artists · YouTube Music" is too long for a half-width panel.
    if (p.artists.length) lists.push({ label: both ? `${short(src)} artists` : 'Top artists', items: p.artists })
    if (p.songs.length) lists.push({ label: both ? `${short(src)} songs` : 'Top songs', items: p.songs.map((s) => s.title) })
  }
  const gap = 36
  let y = 600
  const shown = lists.slice(0, 2)
  if (shown.length) {
    const colW = shown.length === 2 ? (CONTENT - gap) / 2 : CONTENT
    shown.forEach((list, c) => {
      const x = PAD + c * (colW + gap)
      panel(ctx, x, y, colW, 540)
      eyebrow(ctx, list.label, x + 40, y + 76, fg, colW - 80, 26)
      list.items.slice(0, 5).forEach((name, n) => {
        const by = y + 168 + n * 78
        setFont(ctx, 500, 30, FONT.mono)
        ctx.fillStyle = fg + '8c'
        ctx.fillText(String(n + 1), x + 40, by)
        setFont(ctx, 600, n === 0 ? 44 : 40, FONT.display, -0.3)
        ctx.fillStyle = fg
        ctx.fillText(ellipsize(ctx, name, colW - 130), x + 88, by)
      })
    })
    y += 540 + gap
  }

  const minutes = totalMinutes(r)
  const genre = platforms.map(([, p]) => p.genre).find(Boolean)
  const stats = [
    minutes > 0 && { label: both && platforms.every(([, p]) => p.minutes) ? 'Total minutes' : 'Minutes', value: num(minutes) },
    genre && { label: 'Top genre', value: genre },
  ].filter((s): s is { label: string; value: string } => Boolean(s))
  if (stats.length) {
    const colW = stats.length === 2 ? (CONTENT - gap) / 2 : CONTENT
    stats.forEach((s, c) => {
      const x = PAD + c * (colW + gap)
      panel(ctx, x, y, colW, 250)
      eyebrow(ctx, s.label, x + 40, y + 76, fg, colW - 80, 26)
      ctx.fillStyle = fg
      fitFont(ctx, s.value, colW - 80, 110, 48, 700, FONT.display)
      ctx.fillText(ellipsize(ctx, s.value, colW - 80), x + 40, y + 200)
    })
    y += 250 + gap
  }

  if (both && y < H - 420) {
    const shared = sharedArtists(r)
    panel(ctx, PAD, y, CONTENT, 240)
    eyebrow(ctx, 'On both apps', PAD + 40, y + 76, fg, CONTENT - 80, 26)
    const text = shared.length ? shared.slice(0, 3).join(', ') : 'Zero overlap.'
    fitFont(ctx, text, CONTENT - 80, 100, 56, 400, FONT.script)
    ctx.fillStyle = signature(ctx, PAD + 40, CONTENT - 80)
    ctx.fillText(ellipsize(ctx, text, CONTENT - 80), PAD + 40, y + 190)
  }

  paintGrain(ctx)
  const blob = await cardToBlob(canvas)
  return new File([blob], `unwrapped-${r.year}-quick.jpg`, { type: CARD_TYPE })
}
