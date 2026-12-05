import type { Insights, RankItem } from '../insights/types'
import { compareDuration, hours, num } from '../format'
import {
  COLORS,
  FONT,
  H,
  MESHES,
  PAD,
  W,
  ellipsize,
  fitFont,
  loadFonts,
  paintGrain,
  paintMesh,
  roundRect,
  setFont,
  signature,
  sparkle,
  wrap,
  type Mesh,
} from './draw'

export type CardId = 'summary' | 'minutes' | 'artists' | 'songs' | 'personality' | 'videos' | 'creators'

export interface CardDef {
  id: CardId
  title: string
}

export interface CardOptions {
  /** Sample data: the card says so, so nobody posts made-up stats as their own. */
  demo?: boolean
  /** Shown in the footer, e.g. "unwrapped.vercel.app". */
  host?: string
}

/** The cards this year has enough data for, in display order. */
export function availableCards(i: Insights): CardDef[] {
  const cards: CardDef[] = []
  if (i.music.ms > 0 || i.video.watches > 0) cards.push({ id: 'summary', title: 'Year summary' })
  if (i.music.topArtists.length > 0) cards.push({ id: 'artists', title: 'Top artists' })
  if (i.music.topSongs.length > 0) cards.push({ id: 'songs', title: 'Top songs' })
  if (i.music.ms > 0) cards.push({ id: 'minutes', title: 'Minutes listened' })
  if (i.personality) cards.push({ id: 'personality', title: 'Personality' })
  if (i.video.watches > 0) cards.push({ id: 'videos', title: 'Videos watched' })
  if (i.video.topCreators.length > 0) cards.push({ id: 'creators', title: 'Top creators' })
  return cards
}

/** Draws one 1080×1920 card. */
export async function renderCard(id: CardId, i: Insights, opts: CardOptions = {}): Promise<HTMLCanvasElement> {
  await loadFonts()
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')!
  ctx.textBaseline = 'alphabetic'
  DRAW[id](ctx, i, opts)
  paintGrain(ctx)
  return canvas
}

/**
 * JPEG, not PNG: the film grain makes a PNG 3–4 MB and slow to encode, and
 * story apps re-encode to JPEG anyway. At 0.92 the difference isn't visible.
 */
export const CARD_TYPE = 'image/jpeg'

export function cardToBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Could not encode the image.'))), CARD_TYPE, 0.92))
}

export function cardFileName(id: CardId, year: number): string {
  return `unwrapped-${year}-${id}.jpg`
}

/* ---------- Shared pieces ---------- */

type Ctx = CanvasRenderingContext2D
const CONTENT = W - PAD * 2

const withAlpha = (hex: string, a: number) => hex + Math.round(a * 255).toString(16).padStart(2, '0')

/** Background, wordmark, year pill and footer. Returns the text color. */
function frame(ctx: Ctx, mesh: Mesh, ink: boolean, i: Insights, opts: CardOptions): string {
  paintMesh(ctx, mesh)
  const fg = ink ? COLORS.ink : COLORS.paper
  ctx.fillStyle = fg
  ctx.textAlign = 'left'

  setFont(ctx, 600, 46, FONT.display, -0.5)
  ctx.fillText('unwrapped', PAD, 170)

  setFont(ctx, 500, 30, FONT.mono, 4)
  const label = String(i.year)
  const pw = ctx.measureText(label).width + 52
  roundRect(ctx, W - PAD - pw, 122, pw, 64, 32)
  ctx.strokeStyle = withAlpha(fg, 0.5)
  ctx.lineWidth = 3
  ctx.stroke()
  ctx.fillText(label, W - PAD - pw + 28, 165)

  setFont(ctx, 500, 26, FONT.mono, 5)
  ctx.globalAlpha = 0.7
  ctx.fillText(opts.demo ? 'SAMPLE DATA · NOT REAL' : (opts.host ?? 'unwrapped').toUpperCase(), PAD, H - 120)
  ctx.textAlign = 'right'
  ctx.fillText('MY YEAR, UNWRAPPED', W - PAD, H - 120)
  ctx.textAlign = 'left'
  ctx.globalAlpha = 1
  return fg
}

function eyebrow(ctx: Ctx, text: string, x: number, y: number, fg: string, width = CONTENT, size = 30) {
  setFont(ctx, 500, size, FONT.mono, size * 0.23)
  ctx.fillStyle = withAlpha(fg, 0.75)
  ctx.fillText(ellipsize(ctx, text.toUpperCase(), width), x, y)
}

/** Draws wrapped lines and returns the baseline of the last one. */
function lines(ctx: Ctx, text: string, y: number, step: number, maxLines = 3, width = CONTENT): number {
  const ls = wrap(ctx, text, width, maxLines)
  ls.forEach((l, n) => ctx.fillText(l, PAD, y + n * step))
  return y + (ls.length - 1) * step
}

/** A headline name: as large as fits, ellipsized if even the smallest size is too wide. */
function bigName(ctx: Ctx, name: string, y: number, max: number, min: number): number {
  const size = fitFont(ctx, name, CONTENT, max, min, 700, FONT.display)
  if ('letterSpacing' in ctx) ctx.letterSpacing = `${-size * 0.02}px`
  ctx.fillText(ellipsize(ctx, name, CONTENT), PAD, y + size * 0.8)
  return y + size * 0.8
}

function sparkles(ctx: Ctx, fg: string) {
  sparkle(ctx, W - 170, 420, 54, fg, 0.85)
  sparkle(ctx, W - 250, 520, 30, fg, 0.6)
  sparkle(ctx, 150, H - 320, 40, fg, 0.5)
}

/* ---------- Cards ---------- */

interface RankSpec {
  mesh: Mesh
  ink: boolean
  kicker: string
  script: string
  items: RankItem[]
  /** Under the #1 name. */
  stat: (item: RankItem) => string
  /** Right column for #2–5. */
  meta: (item: RankItem) => string
}

function rankCard(ctx: Ctx, i: Insights, opts: CardOptions, s: RankSpec) {
  const fg = frame(ctx, s.mesh, s.ink, i, opts)
  sparkles(ctx, fg)
  eyebrow(ctx, s.kicker, PAD, 520, fg)

  ctx.fillStyle = fg
  setFont(ctx, 400, 100, FONT.script)
  ctx.fillText(s.script, PAD - 6, 640)

  const [top, ...rest] = s.items
  setFont(ctx, 700, 160, FONT.display)
  let y = bigName(ctx, top.name, 690, 170, 76)

  setFont(ctx, 700, 42, FONT.sans)
  ctx.fillStyle = withAlpha(fg, 0.85)
  ctx.fillText(ellipsize(ctx, s.stat(top), CONTENT), PAD, y + 80)

  y += 150
  ctx.fillStyle = withAlpha(fg, 0.25)
  ctx.fillRect(PAD, y, CONTENT, 3)

  y += 120
  for (const [n, item] of rest.slice(0, 4).entries()) {
    ctx.fillStyle = fg
    setFont(ctx, 400, 80, FONT.script)
    ctx.fillText(String(n + 2), PAD, y + 8)

    setFont(ctx, 500, 30, FONT.mono, 1)
    ctx.textAlign = 'right'
    ctx.globalAlpha = 0.8
    const meta = s.meta(item)
    ctx.fillText(meta, W - PAD, y)
    const metaW = ctx.measureText(meta).width
    ctx.textAlign = 'left'
    ctx.globalAlpha = 1

    const nameW = CONTENT - 110 - metaW - 36
    setFont(ctx, 600, 54, FONT.display, -0.5)
    ctx.fillText(ellipsize(ctx, item.name, nameW), PAD + 110, y)
    if (item.sub) {
      setFont(ctx, 500, 34, FONT.sans)
      ctx.globalAlpha = 0.7
      ctx.fillText(ellipsize(ctx, item.sub, nameW), PAD + 110, y + 50)
      ctx.globalAlpha = 1
    }
    y += item.sub ? 160 : 130
  }
}

/** A big counted number with a script line under it. */
function numberCard(ctx: Ctx, i: Insights, opts: CardOptions, s: { mesh: Mesh; kicker: string; value: number; unit: string; script: string; note?: string }) {
  const fg = frame(ctx, s.mesh, true, i, opts)
  sparkles(ctx, fg)
  eyebrow(ctx, s.kicker, PAD, 700, fg)

  ctx.fillStyle = fg
  let y = bigName(ctx, num(s.value), 750, 300, 120)

  setFont(ctx, 600, 96, FONT.display, -1)
  ctx.fillText(s.unit, PAD, y + 120)

  setFont(ctx, 400, 92, FONT.script)
  y = lines(ctx, s.script, y + 280, 108, 3)

  if (s.note) {
    setFont(ctx, 700, 42, FONT.sans)
    ctx.globalAlpha = 0.75
    ctx.fillText(ellipsize(ctx, s.note, CONTENT), PAD, y + 110)
    ctx.globalAlpha = 1
  }
}

function personalityCard(ctx: Ctx, i: Insights, opts: CardOptions) {
  const p = i.personality!
  const fg = frame(ctx, MESHES.orchid, false, i, opts)
  sparkles(ctx, fg)
  eyebrow(ctx, `my ${i.year} personality`, PAD, 640, fg)

  ctx.fillStyle = fg
  setFont(ctx, 600, 80, FONT.display, -1)
  ctx.fillText('I’m…', PAD, 780)

  const size = fitFont(ctx, p.name, CONTENT, 220, 120, 400, FONT.script)
  let y = lines(ctx, p.name, 780 + size * 1.05, size * 1.05, 2)

  setFont(ctx, 700, 50, FONT.sans)
  y = lines(ctx, p.tagline, y + 120, 64, 3)

  setFont(ctx, 500, 40, FONT.sans)
  const reason = wrap(ctx, p.reason, CONTENT - 88, 4)
  const boxH = reason.length * 54 + 70
  roundRect(ctx, PAD, y + 70, CONTENT, boxH, 40)
  ctx.fillStyle = withAlpha(COLORS.ink, 0.2)
  ctx.fill()
  ctx.fillStyle = fg
  reason.forEach((l, n) => ctx.fillText(l, PAD + 44, y + 70 + 76 + n * 54))
}

function panel(ctx: Ctx, x: number, y: number, w: number, h: number) {
  roundRect(ctx, x, y, w, h, 36)
  ctx.fillStyle = 'rgba(255,255,255,0.06)'
  ctx.fill()
  ctx.strokeStyle = 'rgba(255,255,255,0.14)'
  ctx.lineWidth = 2
  ctx.stroke()
}

function summaryCard(ctx: Ctx, i: Insights, opts: CardOptions) {
  const { music, video, personality } = i
  const fg = frame(ctx, MESHES.night, false, i, opts)
  sparkle(ctx, W - 170, 330, 50, COLORS.lilac, 0.9)

  ctx.fillStyle = fg
  setFont(ctx, 700, 150, FONT.display, -4)
  ctx.fillText(`My ${i.year}`, PAD, 390)
  setFont(ctx, 400, 120, FONT.script)
  ctx.fillStyle = signature(ctx, PAD, 520)
  ctx.fillText('unwrapped.', PAD + 6, 520)

  const lists = [
    music.topArtists.length > 0 && { label: 'Top artists', items: music.topArtists },
    music.topSongs.length > 0 && { label: 'Top songs', items: music.topSongs },
    video.topCreators.length > 0 && { label: 'Top creators', items: video.topCreators },
  ]
    .filter((l): l is { label: string; items: RankItem[] } => Boolean(l))
    .slice(0, 2)
  const gap = 36
  let y = 600

  if (lists.length > 0) {
    const colW = lists.length === 2 ? (CONTENT - gap) / 2 : CONTENT
    lists.forEach((list, c) => {
      const x = PAD + c * (colW + gap)
      panel(ctx, x, y, colW, 540)
      eyebrow(ctx, list.label, x + 40, y + 76, fg, colW - 80, 26)
      list.items.slice(0, 5).forEach((item, n) => {
        const by = y + 168 + n * 78
        setFont(ctx, 500, 30, FONT.mono)
        ctx.fillStyle = withAlpha(fg, 0.55)
        ctx.fillText(String(n + 1), x + 40, by)
        setFont(ctx, 600, n === 0 ? 44 : 40, FONT.display, -0.3)
        ctx.fillStyle = fg
        ctx.fillText(ellipsize(ctx, item.name, colW - 130), x + 88, by)
      })
    })
    y += 540 + gap
  }

  const stats = [
    music.ms > 0 && { label: 'Minutes', value: num(music.ms / 60_000) },
    video.watches > 0 && { label: 'Videos', value: num(video.watches) },
  ].filter((s): s is { label: string; value: string } => Boolean(s))
  if (stats.length > 0) {
    const colW = stats.length === 2 ? (CONTENT - gap) / 2 : CONTENT
    stats.forEach((s, c) => {
      const x = PAD + c * (colW + gap)
      panel(ctx, x, y, colW, 250)
      eyebrow(ctx, s.label, x + 40, y + 76, fg, colW - 80, 26)
      ctx.fillStyle = fg
      fitFont(ctx, s.value, colW - 80, 110, 56, 700, FONT.display)
      ctx.fillText(s.value, x + 40, y + 200)
    })
    y += 250 + gap
  }

  if (personality) {
    panel(ctx, PAD, y, CONTENT, 240)
    eyebrow(ctx, 'My personality', PAD + 40, y + 76, fg, CONTENT - 80, 26)
    fitFont(ctx, personality.name, CONTENT - 80, 120, 70, 400, FONT.script)
    ctx.fillStyle = signature(ctx, PAD + 40, CONTENT - 80)
    ctx.fillText(personality.name, PAD + 40, y + 196)
  }
}

const DRAW: Record<CardId, (ctx: Ctx, i: Insights, opts: CardOptions) => void> = {
  summary: summaryCard,
  personality: personalityCard,
  artists: (ctx, i, opts) =>
    rankCard(ctx, i, opts, {
      mesh: MESHES.sunset,
      ink: true,
      kicker: `my top artists of ${i.year}`,
      script: 'on heavy rotation',
      items: i.music.topArtists,
      stat: (a) => `${num(a.plays)} plays · ${hours(a.ms)} hours`,
      meta: (a) => `${hours(a.ms)} HRS`,
    }),
  songs: (ctx, i, opts) =>
    rankCard(ctx, i, opts, {
      mesh: MESHES.ocean,
      ink: false,
      kicker: `my top songs of ${i.year}`,
      script: 'stuck in my head',
      items: i.music.topSongs,
      stat: (s) => `${s.sub ? `${s.sub} · ` : ''}${num(s.plays)} plays`,
      meta: (s) => `${num(s.plays)}×`,
    }),
  creators: (ctx, i, opts) =>
    rankCard(ctx, i, opts, {
      mesh: MESHES.ember,
      ink: false,
      kicker: `my top creators of ${i.year}`,
      script: 'my daily dose',
      items: i.video.topCreators,
      stat: (c) => `${num(c.plays)} videos watched`,
      meta: (c) => `${num(c.plays)} VIDEOS`,
    }),
  minutes: (ctx, i, opts) =>
    numberCard(ctx, i, opts, {
      mesh: MESHES.music,
      kicker: 'this year i listened for',
      value: i.music.ms / 60_000,
      unit: 'minutes',
      script: `${compareDuration(i.music.ms)}.`,
      note: i.music.podcastMs > 3_600_000 ? `including ${hours(i.music.podcastMs)} hours of podcasts` : undefined,
    }),
  videos: (ctx, i, opts) =>
    numberCard(ctx, i, opts, {
      mesh: MESHES.video,
      kicker: 'on youtube this year i watched',
      value: i.video.watches,
      unit: 'videos',
      script: `${i.video.estimated ? 'about ' : ''}${hours(i.video.ms)} hours of screen time.`,
      note: `${num(i.video.uniqueVideos)} different videos`,
    }),
}
