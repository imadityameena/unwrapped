/**
 * Canvas helpers for share cards. Cards are drawn directly with the 2D API
 * (not screenshotted from the DOM) so the output is identical everywhere and
 * nothing leaves the browser.
 */

export const W = 1080
export const H = 1920
export const PAD = 96

export const COLORS = {
  ink: '#09080f',
  paper: '#f7f4ee',
  mute: '#a7a2bd',
  music: '#5ef2b8',
  sky: '#7cc8ff',
  lilac: '#b9a7ff',
  rose: '#ff7ac6',
  peach: '#ffb38a',
  video: '#ff6b6b',
}

export const FONT = {
  display: '"Clash Display", "Syne", ui-sans-serif, sans-serif',
  sans: '"Satoshi", "Inter", ui-sans-serif, sans-serif',
  script: '"Yellowtail", "Brush Script MT", cursive',
  mono: 'ui-monospace, "SF Mono", "JetBrains Mono", Menlo, monospace',
}

/** Wait for the web fonts the cards use, so the first card isn't drawn in a fallback. */
export async function loadFonts(): Promise<void> {
  const faces = ['700 100px "Clash Display"', '600 100px "Clash Display"', '500 40px "Satoshi"', '700 40px "Satoshi"', '400 100px "Yellowtail"']
  await Promise.all(faces.map((f) => document.fonts.load(f).catch(() => [])))
}

/* ---------- Backgrounds (same meshes as the CSS utilities) ---------- */

/** [centerX, centerY, radiusX, radiusY] as fractions of the card, color as #rrggbb or #rrggbbaa, and where it fades out. */
type Layer = [number, number, number, number, string, number]
export interface Mesh {
  base: string
  layers: Layer[]
}

export const MESHES = {
  night: { base: '#161325', layers: [[1, 0, 1, 0.7, '#b9a7ff73', 0.6], [0, 1, 0.9, 0.7, '#5ef2b840', 0.6]] },
  music: { base: '#2fd99a', layers: [[0, 0, 1.2, 0.8, '#b6ffe0', 0.55], [1, 0.3, 0.9, 0.7, '#7cc8ff', 0.6], [0.3, 1, 1.2, 0.9, '#0e8a63', 0.65]] },
  sunset: { base: '#ff6b8a', layers: [[0, 0, 1.1, 0.8, '#ffd1a8', 0.55], [1, 0.2, 0.9, 0.8, '#ff7ac6', 0.6], [0.4, 1, 1.2, 0.9, '#6d3bf0', 0.65]] },
  ocean: { base: '#3b4fd1', layers: [[0, 0, 1.1, 0.8, '#7cc8ff', 0.55], [1, 0.6, 0.9, 0.8, '#8b5cf6', 0.6], [0.2, 1, 1.2, 0.9, '#1b2a6b', 0.65]] },
  video: { base: '#ff6b6b', layers: [[1, 0, 1.1, 0.8, '#ffe0a8', 0.55], [0, 0.4, 0.9, 0.8, '#ff7ac6', 0.6], [0.6, 1, 1.2, 0.9, '#b3261c', 0.65]] },
  orchid: { base: '#9b4dd8', layers: [[0, 0, 1.1, 0.8, '#ffb0e0', 0.55], [1, 0.4, 0.9, 0.8, '#b9a7ff', 0.6], [0.3, 1, 1.2, 0.9, '#4b1d8f', 0.65]] },
  // Quick Mode, by app: Spotify green, YouTube red, or both meeting in the middle.
  spotify: { base: '#0b1510', layers: [[0, 0, 1.1, 0.75, '#1ed76073', 0.65], [1, 1, 1, 0.8, '#0e8a4f59', 0.6], [1, 0.1, 0.7, 0.5, '#b9a7ff33', 0.6]] },
  youtube: { base: '#16090b', layers: [[1, 0, 1.1, 0.75, '#ff003373', 0.65], [0, 1, 1, 0.8, '#b3001e59', 0.6], [0, 0.15, 0.7, 0.5, '#ff7ac633', 0.6]] },
  duo: { base: '#0f0c14', layers: [[0, 0, 1.05, 0.62, '#1ed7606b', 0.65], [1, 1, 1.05, 0.7, '#ff00336b', 0.65], [1, 0.25, 0.65, 0.45, '#b9a7ff40', 0.6]] },
  candy: { base: '#ffb3d9', layers: [[0, 0, 1.1, 0.8, '#fff0f7', 0.55], [1, 0.3, 0.9, 0.8, '#c9b8ff', 0.6], [0.3, 1, 1.2, 0.9, '#ff7ac6', 0.65]] },
  gold: { base: '#15110a', layers: [[1, 0, 1.05, 0.7, '#ffd84d6b', 0.65], [0, 1, 1, 0.8, '#ff9f4359', 0.6], [0, 0.2, 0.7, 0.5, '#fff1c233', 0.6]] },
  ember: { base: '#1c0f16', layers: [[1, 0, 1, 0.7, '#ff6b6b80', 0.6], [0, 1, 0.9, 0.7, '#ffb38a4d', 0.6]] },
} satisfies Record<string, Mesh>

export function paintMesh(ctx: CanvasRenderingContext2D, mesh: Mesh) {
  ctx.fillStyle = mesh.base
  ctx.fillRect(0, 0, W, H)
  // CSS paints the first layer on top, so draw them back to front.
  for (const [x, y, rx, ry, color, stop] of [...mesh.layers].reverse()) {
    ctx.save()
    ctx.translate(x * W, y * H)
    ctx.scale(rx * W, ry * H)
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1)
    g.addColorStop(0, color)
    // Fade to the same hue, not to transparent black, to avoid a grey rim.
    g.addColorStop(stop, color.slice(0, 7) + '00')
    ctx.fillStyle = g
    ctx.fillRect(-4, -4, 8, 8)
    ctx.restore()
  }
}

let noise: HTMLCanvasElement | null = null

/** Film grain, like the site's overlay. */
export function paintGrain(ctx: CanvasRenderingContext2D) {
  if (!noise) {
    noise = document.createElement('canvas')
    noise.width = noise.height = 256
    const n = noise.getContext('2d')!
    const img = n.createImageData(256, 256)
    for (let i = 0; i < img.data.length; i += 4) {
      const v = Math.random() * 255
      img.data[i] = img.data[i + 1] = img.data[i + 2] = v
      img.data[i + 3] = 255
    }
    n.putImageData(img, 0, 0)
  }
  ctx.save()
  ctx.globalAlpha = 0.07
  ctx.globalCompositeOperation = 'overlay'
  ctx.fillStyle = ctx.createPattern(noise, 'repeat')!
  ctx.fillRect(0, 0, W, H)
  ctx.restore()
}

/* ---------- Text ---------- */

export function setFont(ctx: CanvasRenderingContext2D, weight: number, size: number, family: string, spacing = 0) {
  ctx.font = `${weight} ${size}px ${family}`
  if ('letterSpacing' in ctx) ctx.letterSpacing = `${spacing}px`
}

/** Largest size from `max` down to `min` at which `text` fits in `width`. */
export function fitFont(ctx: CanvasRenderingContext2D, text: string, width: number, max: number, min: number, weight: number, family: string): number {
  let size = max
  setFont(ctx, weight, size, family)
  while (size > min && ctx.measureText(text).width > width) {
    size = Math.max(min, Math.floor(size * 0.94))
    setFont(ctx, weight, size, family)
  }
  return size
}

/** Cuts `text` with an ellipsis so it fits in `width` at the current font. */
export function ellipsize(ctx: CanvasRenderingContext2D, text: string, width: number): string {
  if (ctx.measureText(text).width <= width) return text
  let lo = 0
  let hi = text.length
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2)
    if (ctx.measureText(text.slice(0, mid).trimEnd() + '…').width <= width) lo = mid
    else hi = mid - 1
  }
  return text.slice(0, lo).trimEnd() + '…'
}

/** Splits text into lines that fit `width`, at most `maxLines` (the last one ellipsized). */
export function wrap(ctx: CanvasRenderingContext2D, text: string, width: number, maxLines = 3): string[] {
  const lines: string[] = []
  let line = ''
  for (const word of text.split(/\s+/)) {
    const next = line ? `${line} ${word}` : word
    if (ctx.measureText(next).width <= width || !line) line = next
    else {
      lines.push(line)
      line = word
    }
  }
  if (line) lines.push(line)
  if (lines.length > maxLines) {
    const kept = lines.slice(0, maxLines)
    kept[maxLines - 1] = ellipsize(ctx, `${kept[maxLines - 1]} ${lines.slice(maxLines).join(' ')}`, width)
    return kept
  }
  return lines.map((l) => ellipsize(ctx, l, width))
}

/** Mint → sky → lilac → rose → peach across a span, for gradient text. */
export function signature(ctx: CanvasRenderingContext2D, x: number, width: number, onLight = false): CanvasGradient {
  const g = ctx.createLinearGradient(x, 0, x + width, 0)
  // On a light background the pastel gradient fades away, so a deeper one is used.
  const stops = onLight ? ['#0e8a63', '#2563eb', '#6d3bf0', '#c2187a', '#d9480f'] : [COLORS.music, COLORS.sky, COLORS.lilac, COLORS.rose, COLORS.peach]
  stops.forEach((c, i) => g.addColorStop(i / 4, c))
  return g
}

/* ---------- Shapes ---------- */

export function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, r)
}

const SPARKLE = new Path2D('M12 0c.6 6.2 5.8 11.4 12 12-6.2.6-11.4 5.8-12 12-.6-6.2-5.8-11.4-12-12C6.2 11.4 11.4 6.2 12 0Z')

export function sparkle(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, color: string, alpha = 1) {
  ctx.save()
  ctx.globalAlpha = alpha
  ctx.translate(x - size / 2, y - size / 2)
  ctx.scale(size / 24, size / 24)
  ctx.fillStyle = color
  ctx.fill(SPARKLE)
  ctx.restore()
}

/* ---------- Card furniture ---------- */

export interface CardOptions {
  /** Sample data: the card says so, so nobody posts made-up stats as their own. */
  demo?: boolean
  /** Shown in the footer, e.g. "unwrapped.vercel.app". */
  host?: string
  /** A color theme picked when sharing; 'original' (or none) keeps each card's own design. */
  style?: CardStyleId
}

export type Ctx = CanvasRenderingContext2D
export const CONTENT = W - PAD * 2

export const withAlpha = (hex: string, a: number) => hex + Math.round(a * 255).toString(16).padStart(2, '0')

/**
 * Instagram covers about the top and bottom 250px of a story with its own UI
 * (progress bar, profile, reply box). Text stays between these lines.
 */
export const SAFE_TOP = 270
export const SAFE_BOTTOM = H - 270
/** Card content should end above this; the footer sits below it. */
export const CONTENT_BOTTOM = SAFE_BOTTOM - 130

/** Background, plus the footer: wordmark, year pill, site address. Returns the text color. */
export function frame(ctx: Ctx, mesh: Mesh, ink: boolean, year: number, opts: CardOptions): string {
  // A theme picked when sharing replaces the card's own background and text color.
  const style = styleOf(opts.style)
  if (style) {
    mesh = style.mesh!
    ink = !!style.ink
  }
  paintMesh(ctx, mesh)
  const fg = ink ? COLORS.ink : COLORS.paper
  ctx.fillStyle = fg
  ctx.textAlign = 'left'

  const base = SAFE_BOTTOM - 54
  setFont(ctx, 600, 46, FONT.display, -0.5)
  ctx.fillText('unwrapped', PAD, base)

  setFont(ctx, 500, 28, FONT.mono, 4)
  const label = String(year)
  const pw = ctx.measureText(label).width + 48
  roundRect(ctx, W - PAD - pw, base - 44, pw, 60, 30)
  ctx.strokeStyle = withAlpha(fg, 0.5)
  ctx.lineWidth = 3
  ctx.stroke()
  ctx.fillText(label, W - PAD - pw + 26, base - 4)

  // The site address, so viewers can make their own. Lower case, the way a link is typed.
  setFont(ctx, 500, opts.demo ? 25 : 28, FONT.mono, opts.demo ? 0 : 1)
  ctx.globalAlpha = 0.8
  ctx.fillText(ellipsize(ctx, `make yours → ${opts.host ?? 'unwrapped'}`, W - PAD * 2 - (opts.demo ? 260 : 0)), PAD, SAFE_BOTTOM)
  if (opts.demo) {
    setFont(ctx, 500, 22, FONT.mono, 4)
    ctx.textAlign = 'right'
    ctx.fillText('SAMPLE DATA', W - PAD, SAFE_BOTTOM)
    ctx.textAlign = 'left'
  }
  ctx.globalAlpha = 1
  return fg
}

export function eyebrow(ctx: Ctx, text: string, x: number, y: number, fg: string, width = CONTENT, size = 30) {
  setFont(ctx, 500, size, FONT.mono, size * 0.23)
  ctx.fillStyle = withAlpha(fg, 0.75)
  ctx.fillText(ellipsize(ctx, text.toUpperCase(), width), x, y)
}

export function sparkles(ctx: Ctx, fg: string) {
  sparkle(ctx, W - 170, 330, 54, fg, 0.85)
  sparkle(ctx, W - 250, 430, 30, fg, 0.6)
  sparkle(ctx, W - 150, CONTENT_BOTTOM - 40, 40, fg, 0.5)
}

export function panel(ctx: Ctx, x: number, y: number, w: number, h: number) {
  roundRect(ctx, x, y, w, h, 36)
  ctx.fillStyle = 'rgba(255,255,255,0.06)'
  ctx.fill()
  ctx.strokeStyle = 'rgba(255,255,255,0.14)'
  ctx.lineWidth = 2
  ctx.stroke()
}

/** An app's colors for its panels: the main accent and a deeper second one for gradients. */
export interface Theme {
  from: string
  to: string
  /** A lighter tint for text on the panel, readable on its own color. */
  text: string
}

export const THEMES = {
  spotify: { from: '#1ed760', to: '#0b8a46', text: '#7dffb0' },
  youtube: { from: '#ff0033', to: '#ff5a5f', text: '#ff9aa6' },
} satisfies Record<string, Theme>

/* ---------- Color themes picked when sharing ---------- */

export type CardStyleId = 'original' | 'midnight' | 'sunset' | 'ocean' | 'orchid' | 'mint' | 'ember' | 'candy' | 'gold'

export interface CardStyle {
  id: CardStyleId
  name: string
  /** What the picker shows: a CSS background. */
  swatch: string
  mesh?: Mesh
  /** Dark text on a light background. */
  ink?: boolean
  /** Panel colors for cards that have them. */
  panel?: Theme
}

export const CARD_STYLES: CardStyle[] = [
  { id: 'original', name: 'Original', swatch: 'conic-gradient(from 200deg, #1ed760, #7cc8ff, #b9a7ff, #ff7ac6, #ff0033, #1ed760)' },
  { id: 'midnight', name: 'Midnight', swatch: 'linear-gradient(135deg, #3a3160, #161325 60%, #1f4a3c)', mesh: MESHES.night, panel: { from: '#b9a7ff', to: '#5ef2b8', text: '#d9d0ff' } },
  { id: 'sunset', name: 'Sunset', swatch: 'linear-gradient(135deg, #ffd1a8, #ff6b8a 50%, #6d3bf0)', mesh: MESHES.sunset, ink: true, panel: { from: '#6d3bf0', to: '#ff7ac6', text: '#3b1580' } },
  { id: 'ocean', name: 'Ocean', swatch: 'linear-gradient(135deg, #7cc8ff, #3b4fd1 55%, #1b2a6b)', mesh: MESHES.ocean, panel: { from: '#7cc8ff', to: '#8b5cf6', text: '#cfe9ff' } },
  { id: 'orchid', name: 'Orchid', swatch: 'linear-gradient(135deg, #ffb0e0, #9b4dd8 55%, #4b1d8f)', mesh: MESHES.orchid, panel: { from: '#ffb0e0', to: '#b9a7ff', text: '#ffe0f3' } },
  { id: 'mint', name: 'Mint', swatch: 'linear-gradient(135deg, #b6ffe0, #2fd99a 55%, #0e8a63)', mesh: MESHES.music, ink: true, panel: { from: '#0e8a63', to: '#7cc8ff', text: '#064d37' } },
  { id: 'ember', name: 'Ember', swatch: 'linear-gradient(135deg, #ff6b6b, #1c0f16 60%, #ffb38a)', mesh: MESHES.ember, panel: { from: '#ff6b6b', to: '#ffb38a', text: '#ffc2b0' } },
  { id: 'candy', name: 'Candy', swatch: 'linear-gradient(135deg, #fff0f7, #ffb3d9 50%, #c9b8ff)', mesh: MESHES.candy, ink: true, panel: { from: '#d6249f', to: '#8b5cf6', text: '#7a0f5a' } },
  { id: 'gold', name: 'Gold', swatch: 'linear-gradient(135deg, #ffd84d, #15110a 60%, #ff9f43)', mesh: MESHES.gold, panel: { from: '#ffd84d', to: '#ff9f43', text: '#ffe9a3' } },
]

export const styleOf = (id?: CardStyleId) => CARD_STYLES.find((s) => s.id === id && s.mesh)


/** A glassy panel washed with an app's colors: gradient fill, glowing gradient rim, a lit top edge. */
export function themedPanel(ctx: Ctx, x: number, y: number, w: number, h: number, t: Theme) {
  ctx.save()
  roundRect(ctx, x, y, w, h, 36)
  const fill = ctx.createLinearGradient(x, y, x + w, y + h)
  fill.addColorStop(0, withAlpha(t.from, 0.3))
  fill.addColorStop(0.55, withAlpha(t.to, 0.16))
  fill.addColorStop(1, 'rgba(255,255,255,0.04)')
  ctx.fillStyle = fill
  ctx.shadowColor = withAlpha(t.from, 0.35)
  ctx.shadowBlur = 40
  ctx.fill()
  ctx.shadowBlur = 0
  // Light from the top-left corner.
  ctx.clip()
  const glow = ctx.createRadialGradient(x + w * 0.15, y, 0, x + w * 0.15, y, w * 0.9)
  glow.addColorStop(0, withAlpha(t.from, 0.28))
  glow.addColorStop(1, withAlpha(t.from, 0))
  ctx.fillStyle = glow
  ctx.fillRect(x, y, w, h)
  ctx.restore()

  roundRect(ctx, x, y, w, h, 36)
  const rim = ctx.createLinearGradient(x, y, x + w, y + h)
  rim.addColorStop(0, withAlpha(t.from, 0.85))
  rim.addColorStop(0.5, withAlpha(t.to, 0.35))
  rim.addColorStop(1, 'rgba(255,255,255,0.1)')
  ctx.strokeStyle = rim
  ctx.lineWidth = 2.5
  ctx.stroke()
}

/** A panel label in an app's color, after a small glowing dot. */
function themedEyebrow(ctx: Ctx, text: string, x: number, y: number, t: Theme, width: number, size: number) {
  ctx.save()
  ctx.fillStyle = t.from
  ctx.shadowColor = t.from
  ctx.shadowBlur = 16
  ctx.beginPath()
  ctx.arc(x + 7, y - size * 0.36, 7, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
  setFont(ctx, 600, size, FONT.mono, size * 0.23)
  ctx.fillStyle = t.text
  ctx.fillText(ellipsize(ctx, text.toUpperCase(), width - 26), x + 26, y)
}

export interface SummarySpec {
  year: number
  /** Up to four lists, two per row; a theme colors its panel by app. */
  lists: { label: string; items: string[]; theme?: Theme }[]
  /** Up to two big numbers or words. */
  stats: { label: string; value: string; theme?: Theme }[]
  /** One last line in script, e.g. the personality. */
  highlight?: { label: string; text: string; theme?: Theme }
}

/** The "My 2026, unwrapped." summary layout shared by the full and Quick Mode cards. */
export function drawSummary(ctx: Ctx, fg: string, s: SummarySpec) {
  sparkle(ctx, W - 170, 320, 50, COLORS.lilac, 0.9)
  ctx.fillStyle = fg
  setFont(ctx, 700, 150, FONT.display, -4)
  ctx.fillText(`My ${s.year}`, PAD, 390)
  setFont(ctx, 400, 120, FONT.script)
  ctx.fillStyle = signature(ctx, PAD, 520, fg === COLORS.ink)
  ctx.fillText('unwrapped.', PAD + 6, 505)

  const gap = 24
  let y = 560
  // One row of two lists; with two apps, a compact row per app (artists | songs).
  const lists = s.lists.slice(0, 4)
  const compact = lists.length > 2
  const panelH = compact ? 348 : 460
  for (let row = 0; row < lists.length; row += 2) {
    const pair = lists.slice(row, row + 2)
    const colW = pair.length === 2 ? (CONTENT - gap) / 2 : CONTENT
    pair.forEach((list, c) => {
      const x = PAD + c * (colW + gap)
      const t = list.theme
      if (t) themedPanel(ctx, x, y, colW, panelH, t)
      else panel(ctx, x, y, colW, panelH)
      if (t) themedEyebrow(ctx, list.label, x + 40, y + (compact ? 60 : 70), t, colW - 80, compact ? 24 : 26)
      else eyebrow(ctx, list.label, x + 40, y + (compact ? 60 : 70), fg, colW - 80, compact ? 24 : 26)
      list.items.slice(0, 5).forEach((name, n) => {
        const by = compact ? y + 120 + n * 49 : y + 150 + n * 70
        setFont(ctx, 500, compact ? 26 : 30, FONT.mono)
        ctx.fillStyle = t ? withAlpha(t.text, n === 0 ? 1 : 0.8) : withAlpha(fg, 0.55)
        ctx.fillText(String(n + 1), x + 40, by)
        const room = colW - (compact ? 120 : 130)
        const size = compact ? (n === 0 ? 34 : 32) : n === 0 ? 44 : 40
        setFont(ctx, 600, size, FONT.display, -0.3)
        // A long name shrinks a little before it's cut short.
        const wide = ctx.measureText(name).width
        if (wide > room) setFont(ctx, 600, Math.max(size * 0.78, (size * room) / wide), FONT.display, -0.3)
        ctx.fillStyle = fg
        ctx.fillText(ellipsize(ctx, name, room), x + (compact ? 80 : 88), by)
      })
    })
    y += panelH + gap
  }

  const stats = s.stats.slice(0, 2)
  if (stats.length) {
    const colW = stats.length === 2 ? (CONTENT - gap) / 2 : CONTENT
    stats.forEach((st, c) => {
      const x = PAD + c * (colW + gap)
      const statH = compact ? 180 : 220
      if (st.theme) themedPanel(ctx, x, y, colW, statH, st.theme)
      else panel(ctx, x, y, colW, statH)
      if (st.theme) themedEyebrow(ctx, st.label, x + 40, y + (compact ? 60 : 70), st.theme, colW - 80, compact ? 24 : 26)
      else eyebrow(ctx, st.label, x + 40, y + (compact ? 60 : 70), fg, colW - 80, compact ? 24 : 26)
      ctx.fillStyle = fg
      fitFont(ctx, st.value, colW - 80, compact ? 80 : 100, 44, 700, FONT.display)
      ctx.fillText(ellipsize(ctx, st.value, colW - 80), x + 40, y + (compact ? 145 : 175))
    })
    y += (compact ? 180 : 220) + gap
  }

  if (s.highlight && y + 210 <= CONTENT_BOTTOM) {
    const t = s.highlight.theme
    if (t) themedPanel(ctx, PAD, y, CONTENT, 210, t)
    else panel(ctx, PAD, y, CONTENT, 210)
    if (t) themedEyebrow(ctx, s.highlight.label, PAD + 40, y + 70, t, CONTENT - 80, 26)
    else eyebrow(ctx, s.highlight.label, PAD + 40, y + 70, fg, CONTENT - 80, 26)
    fitFont(ctx, s.highlight.text, CONTENT - 80, 110, 60, 400, FONT.script)
    if (t) {
      // The name in the app's own colors.
      const g = ctx.createLinearGradient(PAD + 40, 0, PAD + 40 + ctx.measureText(s.highlight.text).width, 0)
      g.addColorStop(0, fg === COLORS.ink ? COLORS.ink : '#fff4e6')
      g.addColorStop(0.5, t.text)
      g.addColorStop(1, t.from)
      ctx.fillStyle = g
    } else ctx.fillStyle = signature(ctx, PAD + 40, CONTENT - 80, fg === COLORS.ink)
    ctx.fillText(ellipsize(ctx, s.highlight.text, CONTENT - 80), PAD + 40, y + 168)
  }
}
