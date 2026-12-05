import { AnimatePresence, motion } from 'motion/react'
import { useCallback, useEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react'

export interface StoryControls {
  restart: () => void
  close: () => void
  /** Opens the share panel, when the player has one. */
  share?: () => void
}

export interface Slide {
  id: string
  /** Background utility, e.g. "mesh-music". */
  bg: string
  /** Dark text and controls, for bright backgrounds. */
  ink?: boolean
  /** How long the slide stays up, in ms. Infinity waits for the viewer. */
  duration?: number
  render: (controls: StoryControls) => ReactNode
}

const DEFAULT_DURATION = 6500
/** A press longer than this pauses; a shorter one is a tap. */
const HOLD_MS = 220

/**
 * Full-screen story: progress bars, auto-advance, tap left/right to move,
 * press and hold to pause, arrow keys, space to pause, Escape to close.
 */
export function StoryPlayer({
  slides,
  label,
  onClose,
  onShare,
  suspended = false,
}: {
  slides: Slide[]
  label: string
  onClose: () => void
  /** Shows a share button; called with the slide on screen. */
  onShare?: (slide: Slide) => void
  /** Something is open over the story (the share panel): pause, and leave the keyboard to it. */
  suspended?: boolean
}) {
  const [index, setIndex] = useState(0)
  const [held, setHeld] = useState(false)
  const [userPaused, setUserPaused] = useState(false)
  const [hidden, setHidden] = useState(false)
  const stage = useRef<HTMLDivElement>(null)
  const press = useRef<{ timer: number; held: boolean } | null>(null)

  const last = slides.length - 1
  const slide = slides[Math.min(index, last)]
  const duration = slide.duration ?? DEFAULT_DURATION
  const paused = held || userPaused || hidden || suspended

  const next = useCallback(() => setIndex((i) => Math.min(i + 1, last)), [last])
  const prev = useCallback(() => setIndex((i) => Math.max(i - 1, 0)), [])
  const controls: StoryControls = {
    restart: () => {
      setUserPaused(false)
      setIndex(0)
    },
    close: onClose,
    share: onShare && (() => onShare(slide)),
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (suspended) return
      if (e.key === 'ArrowRight') next()
      else if (e.key === 'ArrowLeft') prev()
      else if (e.key === 'Escape') onClose()
      else if (e.key === ' ' && !(e.target instanceof HTMLButtonElement)) {
        e.preventDefault()
        setUserPaused((p) => !p)
      } else return
    }
    const onVisibility = () => setHidden(document.hidden)
    window.addEventListener('keydown', onKey)
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      window.removeEventListener('keydown', onKey)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [next, prev, onClose, suspended])

  const isControl = (e: PointerEvent) => (e.target as HTMLElement).closest('button, a') !== null

  const onPointerDown = (e: PointerEvent) => {
    if (isControl(e) || e.button !== 0) return
    const p = { held: false, timer: 0 }
    p.timer = window.setTimeout(() => {
      p.held = true
      setHeld(true)
    }, HOLD_MS)
    press.current = p
  }

  const onPointerUp = (e: PointerEvent) => {
    const p = press.current
    press.current = null
    if (!p) return
    window.clearTimeout(p.timer)
    if (p.held) {
      setHeld(false)
      return
    }
    const rect = stage.current?.getBoundingClientRect()
    if (rect && e.clientX - rect.left < rect.width * 0.3) prev()
    else next()
  }

  const onPointerCancel = () => {
    if (press.current) window.clearTimeout(press.current.timer)
    press.current = null
    setHeld(false)
  }

  const tone = slide.ink ? 'text-ink' : 'text-paper'

  return (
    <div className="fixed inset-0 z-50 grid place-items-center overflow-hidden bg-ink">
      {/* Blurred copy of the slide background behind the phone frame on wide screens */}
      <AnimatePresence initial={false}>
        <motion.div
          key={slide.bg}
          aria-hidden
          className={`absolute inset-[-10%] scale-110 opacity-40 blur-3xl ${slide.bg}`}
          initial={{ opacity: 0 }}
          animate={{ opacity: 0.4 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.8 }}
        />
      </AnimatePresence>

      <div
        ref={stage}
        role="region"
        aria-roledescription="story"
        aria-label={label}
        onPointerDown={onPointerDown}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerCancel}
        onPointerLeave={onPointerCancel}
        onContextMenu={(e) => e.preventDefault()}
        className={`@container relative h-dvh w-full touch-none select-none overflow-hidden [-webkit-touch-callout:none] sm:aspect-[9/16] sm:h-[min(92dvh,880px)] sm:w-auto sm:rounded-[2.2rem] sm:shadow-[0_40px_120px_-30px_rgb(0_0_0/0.8)] ${tone}`}
      >
        <AnimatePresence initial={false}>
          <motion.div
            key={slide.id}
            className={`absolute inset-0 ${slide.bg}`}
            initial={{ opacity: 0, scale: 1.06 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.97 }}
            transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
            aria-live="polite"
            aria-label={`Slide ${index + 1} of ${slides.length}`}
          >
            {slide.render(controls)}
          </motion.div>
        </AnimatePresence>

        {/* Top bar: progress, label, pause, close */}
        <div className="absolute inset-x-0 top-0 z-10 bg-gradient-to-b from-black/25 to-transparent px-4 pb-6 pt-3">
          <Progress count={slides.length} index={index} duration={duration} paused={paused} onDone={next} ink={slide.ink} />
          <div className="mt-3 flex items-center justify-between">
            <p className="font-display text-sm font-semibold tracking-tight">{label}</p>
            <div className="flex items-center gap-1">
              <IconButton label={userPaused ? 'Play' : 'Pause'} onClick={() => setUserPaused((p) => !p)}>
                {userPaused ? (
                  <path d="M8 5v14l11-7z" fill="currentColor" />
                ) : (
                  <path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z" fill="currentColor" />
                )}
              </IconButton>
              {onShare && (
                <IconButton label="Share this slide" onClick={() => onShare(slide)}>
                  <path d="M12 15V3m0 0L7.5 7.5M12 3l4.5 4.5M5 12v7.5h14V12" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" fill="none" />
                </IconButton>
              )}
              <IconButton label="Close story" onClick={onClose}>
                <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
              </IconButton>
            </div>
          </div>
        </div>

        {held && <span className="sr-only">Paused</span>}
      </div>
    </div>
  )
}

function IconButton({ label, onClick, children }: { label: string; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className="grid size-9 place-items-center rounded-full transition hover:bg-white/15 active:scale-90"
    >
      <svg viewBox="0 0 24 24" className="size-5" aria-hidden>
        {children}
      </svg>
    </button>
  )
}

/**
 * One bar per slide. The active bar fills on requestAnimationFrame (not a CSS
 * animation, which the reduced-motion override would cut to zero and skip
 * every slide). Calls `onDone` when it is full.
 */
function Progress({
  count,
  index,
  duration,
  paused,
  onDone,
  ink,
}: {
  count: number
  index: number
  duration: number
  paused: boolean
  onDone: () => void
  ink?: boolean
}) {
  const fill = useRef<HTMLDivElement>(null)
  const elapsed = useRef(0)
  const done = useRef(onDone)

  useEffect(() => {
    done.current = onDone
  }, [onDone])

  useEffect(() => {
    elapsed.current = 0
  }, [index])

  useEffect(() => {
    const paint = (p: number) => {
      if (fill.current) fill.current.style.transform = `scaleX(${p})`
    }
    if (!Number.isFinite(duration)) {
      paint(1)
      return
    }
    paint(Math.min(1, elapsed.current / duration))
    if (paused) return
    let raf = 0
    let prevNow = performance.now()
    const tick = (now: number) => {
      // Clamp the step so a long-throttled frame does not skip the slide.
      elapsed.current += Math.min(100, now - prevNow)
      prevNow = now
      const p = Math.min(1, elapsed.current / duration)
      paint(p)
      if (p >= 1) done.current()
      else raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [index, paused, duration])

  return (
    <div className="flex gap-1">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className={`h-[3px] flex-1 overflow-hidden rounded-full ${ink ? 'bg-ink/20' : 'bg-white/25'}`}>
          <div
            // Remount when a bar changes state, so a half-filled bar never lingers.
            key={i < index ? 'done' : i === index ? `active-${index}` : 'todo'}
            ref={i === index ? fill : undefined}
            className={`h-full origin-left rounded-full ${ink ? 'bg-ink' : 'bg-paper'}`}
            style={{ transform: `scaleX(${i < index ? 1 : 0})` }}
          />
        </div>
      ))}
    </div>
  )
}
