import { num } from '../format'
import { CARD_TYPE, cardToBlob } from '../share/cards'
import { CONTENT, CONTENT_BOTTOM, FONT, H, MESHES, PAD, W, ellipsize, eyebrow, fitFont, frame, loadFonts, paintGrain, panel, roundRect, setFont, sparkle, withAlpha, wrap, type CardOptions } from '../share/draw'
import type { Match, Snapshot } from './snapshot'

/** The "our music match" story card. */
export async function renderCompareCard(me: Snapshot, them: Snapshot, m: Match, opts: CardOptions = {}): Promise<File> {
  await loadFonts()
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')!
  ctx.textBaseline = 'alphabetic'

  // The invite's year: that's the year being compared.
  const fg = frame(ctx, MESHES.orchid, false, them.year, opts)
  // Top sparkles only: the bottom one would sit on the minutes bars.
  sparkle(ctx, W - 170, 330, 54, fg, 0.85)
  sparkle(ctx, W - 250, 430, 30, fg, 0.6)
  const friend = them.name ?? 'my friend'

  eyebrow(ctx, 'our music match', PAD, 380, fg)
  ctx.fillStyle = fg
  setFont(ctx, 600, 60, FONT.display, -0.5)
  ctx.fillText(ellipsize(ctx, `me × ${friend}`, CONTENT), PAD, 460)

  const score = `${m.score}%`
  const size = fitFont(ctx, score, CONTENT, 280, 180, 700, FONT.display)
  if ('letterSpacing' in ctx) ctx.letterSpacing = `${-size * 0.03}px`
  ctx.fillText(score, PAD - 8, 470 + size * 0.85)
  let y = 470 + size * 0.85

  setFont(ctx, 400, 96, FONT.script)
  ctx.fillText(ellipsize(ctx, m.verdict, CONTENT), PAD, y + 110)
  y += 110

  setFont(ctx, 700, 42, FONT.sans)
  ctx.globalAlpha = 0.9
  for (const line of wrap(ctx, m.roast, CONTENT, 2)) {
    y += 62
    ctx.fillText(line, PAD, y)
  }
  ctx.globalAlpha = 1

  // What they share.
  const shared = [...m.sharedArtists, ...m.sharedSongs].slice(0, 3)
  const boxY = y + 60
  const boxH = 70 + Math.max(1, shared.length) * 62 + 20
  panel(ctx, PAD, boxY, CONTENT, boxH)
  eyebrow(ctx, shared.length ? 'we both love' : 'in common', PAD + 44, boxY + 64, fg, CONTENT - 88, 26)
  ctx.fillStyle = fg
  setFont(ctx, 600, 46, FONT.display, -0.3)
  if (shared.length) shared.forEach((s, n) => ctx.fillText(ellipsize(ctx, s, CONTENT - 88), PAD + 44, boxY + 130 + n * 62))
  else ctx.fillText('Nothing. Yet.', PAD + 44, boxY + 130)

  // Minutes, side by side as bars.
  const rows = [
    { label: 'me', value: me.minutes },
    { label: friend, value: them.minutes },
  ].filter((r): r is { label: string; value: number } => !!r.value)
  if (rows.length === 2 && boxY + boxH + 60 + 40 + 2 * 62 <= CONTENT_BOTTOM) {
    let ry = boxY + boxH + 60
    eyebrow(ctx, 'minutes listened', PAD, ry + 10, fg, CONTENT, 26)
    ry += 40
    const max = Math.max(...rows.map((r) => r.value))
    for (const r of rows) {
      const bw = Math.max(40, (CONTENT - 300) * (r.value / max))
      roundRect(ctx, PAD, ry, bw, 46, 23)
      ctx.fillStyle = withAlpha(fg, r.label === 'me' ? 0.9 : 0.5)
      ctx.fill()
      ctx.fillStyle = fg
      setFont(ctx, 600, 34, FONT.display)
      ctx.fillText(ellipsize(ctx, `${r.label} · ${num(r.value)}`, 280), PAD + bw + 20, ry + 35)
      ry += 62
    }
  }

  paintGrain(ctx)
  const blob = await cardToBlob(canvas)
  return new File([blob], `unwrapped-${them.year}-match.jpg`, { type: CARD_TYPE })
}
