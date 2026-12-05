import type { ReactNode } from 'react'

/** Decorative pieces: sparkles, a hand-drawn squiggle, a spinning sticker, a marquee band. */

export function Sparkle({ className = '', color = 'currentColor' }: { className?: string; color?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden>
      <path d="M12 0c.6 6.2 5.8 11.4 12 12-6.2.6-11.4 5.8-12 12-.6-6.2-5.8-11.4-12-12C6.2 11.4 11.4 6.2 12 0Z" fill={color} />
    </svg>
  )
}

/** A loose, hand-drawn underline. */
export function Squiggle({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 300 24" preserveAspectRatio="none" className={className} aria-hidden>
      <defs>
        <linearGradient id="squiggle-g" x1="0" x2="1">
          <stop offset="0" stopColor="#5EF2B8" />
          <stop offset="0.5" stopColor="#B9A7FF" />
          <stop offset="1" stopColor="#FF7AC6" />
        </linearGradient>
      </defs>
      <path
        d="M4 16C40 6 62 20 96 12s60-6 92 2 66 2 108-8"
        fill="none"
        stroke="url(#squiggle-g)"
        strokeWidth="5"
        strokeLinecap="round"
        pathLength={1}
        className="animate-draw [stroke-dasharray:1] [stroke-dashoffset:1]"
      />
    </svg>
  )
}

/** Round sticker with text running around the edge, slowly spinning. */
export function SpinningSticker({ text, children, className = '' }: { text: string; children?: ReactNode; className?: string }) {
  return (
    <div className={`grid size-28 shrink-0 place-items-center rounded-full bg-sun text-ink shadow-[0_12px_30px_-8px] shadow-sun/50 ${className}`}>
      <svg viewBox="0 0 100 100" className="absolute inset-0 animate-spin-slow" aria-hidden>
        <defs>
          <path id="sticker-circle" d="M50,50 m-37,0 a37,37 0 1,1 74,0 a37,37 0 1,1 -74,0" />
        </defs>
        <text className="fill-ink font-display text-[10.5px] font-semibold uppercase tracking-[0.18em]">
          <textPath href="#sticker-circle">{text}</textPath>
        </text>
      </svg>
      <div className="relative">{children}</div>
    </div>
  )
}

/** Tilted, endlessly scrolling band of words. */
export function Marquee({ items, className = '' }: { items: { text: string; script?: boolean }[]; className?: string }) {
  const row = (hidden: boolean) => (
    <div className="flex shrink-0 items-center gap-8 pr-8" aria-hidden={hidden || undefined}>
      {items.map((it, i) => (
        <span key={i} className="flex items-center gap-8 whitespace-nowrap">
          <span
            className={
              it.script
                ? 'font-script text-4xl leading-none sm:text-5xl'
                : 'font-display text-2xl font-bold uppercase tracking-tight sm:text-3xl'
            }
          >
            {it.text}
          </span>
          <Sparkle className="size-5 shrink-0" />
        </span>
      ))}
    </div>
  )
  return (
    <div className={`overflow-hidden py-4 ${className}`}>
      <div className="flex w-max animate-marquee hover:[animation-play-state:paused]">
        {row(false)}
        {row(true)}
      </div>
    </div>
  )
}
