import { motion } from 'motion/react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { num } from '../../lib/format'
import { renderQuickCard } from '../../lib/quick/card'
import { platformsOf, totalMinutes } from '../../lib/quick/recap'
import type { QuickRecap } from '../../lib/quick/types'
import { canShareFiles, download, share } from '../../lib/share/actions'
import { Frame, Script, Sparkles } from './blocks'
import { pop, rise } from './motion'

/** Last Quick Mode slide: summary, share card, edit, replay. */
export function QuickOutro({ r, restart }: { r: QuickRecap; restart: () => void }) {
  const [making, setMaking] = useState(false)
  const minutes = totalMinutes(r)
  const top = platformsOf(r).find(([, p]) => p.artists.length)?.[1].artists[0]
  const genre = platformsOf(r).find(([, p]) => p.genre)?.[1].genre
  const stats = [
    minutes > 0 && { label: 'minutes', value: num(minutes) },
    top && { label: 'top artist', value: top },
    genre && { label: 'top genre', value: genre },
  ].filter((s): s is { label: string; value: string } => Boolean(s))

  const saveCard = async () => {
    setMaking(true)
    try {
      const file = await renderQuickCard(r, { host: location.host })
      if (canShareFiles) await share([file])
      else download(file, file.name)
    } finally {
      setMaking(false)
    }
  }

  const ghost =
    'rounded-full border border-white/20 bg-white/5 px-4 py-[3.2cqw] text-center font-display text-[3.8cqw] font-semibold backdrop-blur transition hover:bg-white/10 active:scale-[0.97]'

  return (
    <Frame stagger={0.15}>
      <Sparkles />
      <Script>that was your</Script>
      <motion.p variants={pop} className="origin-left font-display text-[24cqw] font-bold leading-[0.9] tracking-tighter text-gradient">
        {r.year}
      </motion.p>
      <div className="mt-[6cqw] grid grid-cols-2 gap-[3cqw]">
        {stats.map((s) => (
          <motion.div key={s.label} variants={rise} className="glass rounded-[4.5cqw] p-[4cqw]">
            <p className="font-mono text-[2.6cqw] uppercase tracking-[0.2em] text-mute">{s.label}</p>
            <p className="mt-[1.5cqw] truncate font-display text-[5.4cqw] font-semibold tracking-tight">{s.value}</p>
          </motion.div>
        ))}
      </div>
      <motion.div variants={rise} className="mt-[7cqw] flex flex-col gap-[2.5cqw]">
        <button
          type="button"
          disabled={making}
          onClick={saveCard}
          className="rounded-full bg-signature px-6 py-[3.6cqw] font-display text-[4.4cqw] font-semibold text-ink shadow-[0_10px_40px_-10px] shadow-lilac/60 transition active:scale-[0.97] disabled:opacity-60"
        >
          {making ? 'Drawing your card…' : canShareFiles ? 'Share your card' : 'Save your share card'}
        </button>
        <div className="grid grid-cols-2 gap-[2.5cqw]">
          <Link to="/quick" className={ghost}>
            Edit details
          </Link>
          <button type="button" onClick={restart} className={ghost}>
            ↺ Watch again
          </button>
        </div>
      </motion.div>
      <motion.p variants={rise} className="mt-[4cqw] text-center text-[3.2cqw] text-mute">
        Want the full story?{' '}
        <Link to="/guide" className="text-paper underline decoration-lilac underline-offset-4">
          Get your data export
        </Link>
      </motion.p>
    </Frame>
  )
}
