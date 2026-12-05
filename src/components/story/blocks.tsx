import { animate, motion, useReducedMotion } from 'motion/react'
import { useEffect, useState, type ReactNode } from 'react'
import { Sparkle } from '../ui/Decor'
import type { RankItem } from '../../lib/insights/types'
import { num } from '../../lib/format'
import { ease, pop, rise } from './motion'

/* ---------- Building blocks ---------- */

/** Slide body: children rise in one after another. */
export function Frame({ children, stagger = 0.22, className = '' }: { children: ReactNode; stagger?: number; className?: string }) {
  return (
    <motion.div
      initial="hidden"
      animate="show"
      variants={{ show: { transition: { staggerChildren: stagger, delayChildren: 0.3 } } }}
      className={`relative flex h-full flex-col justify-center px-[9cqw] pb-[14cqw] pt-[26cqw] ${className}`}
    >
      {children}
    </motion.div>
  )
}

export function Kicker({ children }: { children: ReactNode }) {
  return (
    <motion.p variants={rise} className="font-mono text-[3.3cqw] uppercase tracking-[0.24em] opacity-75">
      {children}
    </motion.p>
  )
}

export function Script({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <motion.p variants={rise} className={`font-script text-[10cqw] leading-[1.1] ${className}`}>
      {children}
    </motion.p>
  )
}

export function Line({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <motion.p variants={rise} className={`font-display text-[5.2cqw] font-semibold leading-snug tracking-tight ${className}`}>
      {children}
    </motion.p>
  )
}

/** A name set as large as its length allows. */
function fit(name: string): string {
  if (name.length <= 8) return 'text-[18cqw]'
  if (name.length <= 14) return 'text-[13.5cqw]'
  if (name.length <= 22) return 'text-[10cqw]'
  return 'text-[7.5cqw]'
}

export function BigName({ name, className = '' }: { name: string; className?: string }) {
  return (
    <motion.p variants={pop} className={`origin-left font-display font-bold leading-[0.95] tracking-tight [overflow-wrap:anywhere] ${fit(name)} ${className}`}>
      {name}
    </motion.p>
  )
}

export function Pill({ children }: { children: ReactNode }) {
  return <span className="rounded-full bg-black/15 px-[3.5cqw] py-[1.6cqw] font-display text-[3.6cqw] font-semibold backdrop-blur">{children}</span>
}

/** Counts up from zero when the slide appears. */
export function CountUp({ value, delay = 0.6, duration = 1.6, format = num }: { value: number; delay?: number; duration?: number; format?: (n: number) => string }) {
  const reduce = useReducedMotion()
  const [shown, setShown] = useState(reduce ? value : 0)
  useEffect(() => {
    if (reduce) return
    const controls = animate(0, value, { duration, delay, ease: [0.16, 1, 0.3, 1], onUpdate: setShown })
    return () => controls.stop()
  }, [value, delay, duration, reduce])
  return <span className="tabular-nums">{format(reduce ? value : shown)}</span>
}

export function BigNumber({ children }: { children: ReactNode }) {
  return (
    <motion.p variants={rise} className="font-display text-[21cqw] font-bold leading-none tracking-tight">
      {children}
    </motion.p>
  )
}

/** Faint oversized glyph in the corner, for texture. */
export function Ghost({ children }: { children: ReactNode }) {
  return (
    <span aria-hidden className="pointer-events-none absolute right-[2cqw] bottom-[6cqw] font-display text-[56cqw] font-bold leading-none opacity-[0.08]">
      {children}
    </span>
  )
}

export function Sparkles() {
  return (
    <>
      <Sparkle className="absolute left-[10cqw] top-[30cqw] size-[5cqw] animate-twinkle opacity-80" />
      <Sparkle className="absolute right-[12cqw] top-[48cqw] size-[3.5cqw] animate-twinkle opacity-70 [animation-delay:0.9s]" />
      <Sparkle className="absolute bottom-[22cqw] right-[20cqw] size-[4cqw] animate-twinkle opacity-60 [animation-delay:1.7s]" />
    </>
  )
}

export function RankList({ items, meta }: { items: RankItem[]; meta: (item: RankItem) => string }) {
  return (
    <ol className="mt-[6cqw] flex flex-col gap-[3.2cqw]">
      {items.slice(0, 5).map((item, i) => (
        <motion.li
          key={item.name + (item.sub ?? '')}
          variants={{
            hidden: { opacity: 0, x: 40 },
            show: { opacity: 1, x: 0, transition: { duration: 0.6, ease } },
          }}
          className="flex items-center gap-[3.5cqw]"
        >
          <span className={`w-[9cqw] shrink-0 font-script leading-none ${i === 0 ? 'text-[11cqw]' : 'text-[8cqw] opacity-80'}`}>{i + 1}</span>
          <span className="min-w-0 flex-1">
            <span className={`block truncate font-display font-semibold tracking-tight ${i === 0 ? 'text-[6.4cqw]' : 'text-[5cqw]'}`}>{item.name}</span>
            {item.sub && <span className="block truncate text-[3.4cqw] opacity-70">{item.sub}</span>}
          </span>
          <span className="shrink-0 font-mono text-[3.2cqw] opacity-75">{meta(item)}</span>
        </motion.li>
      ))}
    </ol>
  )
}

