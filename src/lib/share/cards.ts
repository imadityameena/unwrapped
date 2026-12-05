import type { Insights, RankItem } from '../insights/types'
import { compareDuration, hours, num } from '../format'
import {
  CONTENT,
  drawSummary,
  FONT,
  H,
  MESHES,
  PAD,
  W,
  ellipsize,
  eyebrow,
  fitFont,
  frame,
  loadFonts,
  paintGrain,
  roundRect,
  setFont,
  sparkles,
  withAlpha,
  wrap,
  COLORS,
  type CardOptions,
  type Ctx,
  type Mesh,
} from './draw'

export type { CardOptions }

export type CardId = 'summary' | 'minutes' | 'artists' | 'songs' | 'personality' | 'videos' | 'creators'

export interface CardDef {
  id: CardId
  title: string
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
  const fg = frame(ctx, s.mesh, s.ink, i.year, opts)
  sparkles(ctx, fg)
  eyebrow(ctx, s.kicker, PAD, 400, fg)

  ctx.fillStyle = fg
  setFont(ctx, 400, 100, FONT.script)
  ctx.fillText(s.script, PAD - 6, 520)

  const [top, ...rest] = s.items
  setFont(ctx, 700, 160, FONT.display)
  let y = bigName(ctx, top.name, 570, 170, 76)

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
  const fg = frame(ctx, s.mesh, true, i.year, opts)
  sparkles(ctx, fg)
  eyebrow(ctx, s.kicker, PAD, 620, fg)

  ctx.fillStyle = fg
  let y = bigName(ctx, num(s.value), 670, 300, 120)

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
  const fg = frame(ctx, MESHES.orchid, false, i.year, opts)
  sparkles(ctx, fg)
  eyebrow(ctx, `my ${i.year} personality`, PAD, 560, fg)

  ctx.fillStyle = fg
  setFont(ctx, 600, 80, FONT.display, -1)
  ctx.fillText('I’m…', PAD, 700)

  const size = fitFont(ctx, p.name, CONTENT, 220, 120, 400, FONT.script)
  let y = lines(ctx, p.name, 700 + size * 1.05, size * 1.05, 2)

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

function summaryCard(ctx: Ctx, i: Insights, opts: CardOptions) {
  const { music, video, personality } = i
  const fg = frame(ctx, MESHES.night, false, i.year, opts)
  const lists = [
    music.topArtists.length > 0 && { label: 'Top artists', items: music.topArtists.map((a) => a.name) },
    music.topSongs.length > 0 && { label: 'Top songs', items: music.topSongs.map((s) => s.name) },
    video.topCreators.length > 0 && { label: 'Top creators', items: video.topCreators.map((c) => c.name) },
  ].filter((l): l is { label: string; items: string[] } => Boolean(l))
  const stats = [
    music.ms > 0 && { label: 'Minutes', value: num(music.ms / 60_000) },
    video.watches > 0 && { label: 'Videos', value: num(video.watches) },
  ].filter((s): s is { label: string; value: string } => Boolean(s))
  drawSummary(ctx, fg, { year: i.year, lists, stats, highlight: personality ? { label: 'My personality', text: personality.name } : undefined })
}

/** A little personality in the script line, scaled to how hard they went. */
const songLine = (s?: RankItem) => (!s ? 'stuck in my head' : s.plays >= 300 ? 'we need to talk' : s.plays >= 120 ? 'on loop. no notes.' : 'stuck in my head')
const artistLine = (a?: RankItem) => (!a ? 'on heavy rotation' : a.ms >= 100 * 3_600_000 ? 'basically my roommate' : a.ms >= 40 * 3_600_000 ? 'my whole personality' : 'on heavy rotation')

const DRAW: Record<CardId, (ctx: Ctx, i: Insights, opts: CardOptions) => void> = {
  summary: summaryCard,
  personality: personalityCard,
  artists: (ctx, i, opts) =>
    rankCard(ctx, i, opts, {
      mesh: MESHES.sunset,
      ink: true,
      kicker: `my top artists of ${i.year}`,
      script: artistLine(i.music.topArtists[0]),
      items: i.music.topArtists,
      stat: (a) => `${num(a.plays)} plays · ${hours(a.ms)} hours`,
      meta: (a) => `${hours(a.ms)} HRS`,
    }),
  songs: (ctx, i, opts) =>
    rankCard(ctx, i, opts, {
      mesh: MESHES.ocean,
      ink: false,
      kicker: `my top songs of ${i.year}`,
      script: songLine(i.music.topSongs[0]),
      items: i.music.topSongs,
      stat: (s) => `${s.sub ? `${s.sub} · ` : ''}${num(s.plays)} plays`,
      meta: (s) => `${num(s.plays)}×`,
    }),
  creators: (ctx, i, opts) =>
    rankCard(ctx, i, opts, {
      mesh: MESHES.ember,
      ink: false,
      kicker: `my top creators of ${i.year}`,
      script: i.video.topCreators[0]?.plays >= 300 ? 'basically family now' : 'my daily dose',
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
