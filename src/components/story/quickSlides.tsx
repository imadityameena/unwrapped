import { motion } from 'motion/react'
import { compareDuration, pct } from '../../lib/format'
import { platformsOf, sharedArtists, sourceName, sourcesPhrase, totalMinutes } from '../../lib/quick/recap'
import type { QuickRecap, QuickSource } from '../../lib/quick/types'
import { BigName, BigNumber, CountUp, Frame, Ghost, Kicker, Line, RankList, Script, Sparkles } from './blocks'
import { ease, pop, rise } from './motion'
import { QuickOutro } from './QuickOutro'
import type { Slide } from './StoryPlayer'

const BG: Record<QuickSource, { minutes: string; list: string }> = {
  spotify: { minutes: 'mesh-music', list: 'mesh-night' },
  ytmusic: { minutes: 'mesh-video', list: 'mesh-ember' },
}

const asItems = (names: string[], subs?: (string | undefined)[]) => names.map((name, n) => ({ name, sub: subs?.[n], plays: 0, ms: 0 }))

/** The lighter story for Quick Mode: only what screenshots can tell us. */
export function buildQuickSlides(r: QuickRecap): Slide[] {
  const platforms = platformsOf(r)
  const both = platforms.length > 1
  const on = (src: QuickSource) => (both ? ` on ${sourceName(src)}` : '')
  const slides: Slide[] = []

  slides.push({
    id: 'intro',
    bg: 'mesh-night',
    duration: 5000,
    render: () => (
      <Frame>
        <Sparkles />
        <Kicker>quick mode</Kicker>
        <motion.p variants={pop} className="origin-left font-display text-[34cqw] font-bold leading-[0.9] tracking-tighter text-gradient">
          {r.year}
        </motion.p>
        <Script className="-rotate-2">the quick version.</Script>
        <Line className="mt-[4cqw] max-w-[72cqw] text-[4.6cqw] font-medium opacity-80">From your {sourcesPhrase(r)}.</Line>
        <motion.p variants={rise} className="absolute bottom-[10cqw] left-[9cqw] font-mono text-[3cqw] uppercase tracking-[0.24em] opacity-60">
          tap to continue →
        </motion.p>
      </Frame>
    ),
  })

  for (const [src, p] of platforms) {
    if (!p.minutes) continue
    const minutes = p.minutes
    slides.push({
      id: `minutes-${src}`,
      bg: BG[src].minutes,
      ink: true,
      render: () => (
        <Frame>
          <Kicker>{both ? `on ${sourceName(src)} you listened for` : 'this year you listened for'}</Kicker>
          <BigNumber>
            <CountUp value={minutes} />
          </BigNumber>
          <Line className="text-[7cqw]">minutes</Line>
          <Script className="mt-[3cqw]">{compareDuration(minutes * 60_000)}.</Script>
        </Frame>
      ),
    })
  }

  const withMinutes = platforms.filter(([, p]) => p.minutes)
  if (withMinutes.length === 2) {
    const total = totalMinutes(r)
    slides.push({
      id: 'split',
      bg: 'mesh-night',
      render: () => (
        <Frame>
          <Kicker>all together</Kicker>
          <BigNumber>
            <span className="text-gradient">
              <CountUp value={total} />
            </span>
          </BigNumber>
          <Line className="text-[6cqw]">minutes of music</Line>
          <div className="mt-[7cqw] flex flex-col gap-[4cqw]">
            {withMinutes.map(([src, p], n) => (
              <motion.div key={src} variants={rise}>
                <div className="flex items-baseline justify-between font-display text-[4.6cqw] font-semibold">
                  <span>{sourceName(src)}</span>
                  <span className="font-mono text-[3.4cqw] opacity-80">{pct(p.minutes! / total)}</span>
                </div>
                <div className="mt-[1.6cqw] h-[4cqw] overflow-hidden rounded-full bg-white/10">
                  <motion.div
                    className={`h-full origin-left rounded-full ${src === 'spotify' ? 'bg-music' : 'bg-video'}`}
                    initial={{ scaleX: 0 }}
                    animate={{ scaleX: Math.max(0.02, p.minutes! / total) }}
                    transition={{ duration: 1.2, delay: 0.9 + n * 0.25, ease }}
                  />
                </div>
              </motion.div>
            ))}
          </div>
        </Frame>
      ),
    })
  }

  const [lead] = platforms.filter(([, p]) => p.artists.length > 0)
  if (lead) {
    const [src, p] = lead
    const sameTop = both && platforms.every(([, q]) => q.artists[0]?.toLowerCase() === p.artists[0].toLowerCase())
    slides.push({
      id: 'top-artist',
      bg: 'mesh-sunset',
      ink: true,
      render: () => (
        <Frame stagger={0.35}>
          <Ghost>1</Ghost>
          <Kicker>{sameTop ? 'your #1 artist on both apps' : `your #1 artist${on(src)}`}</Kicker>
          <Script>the one on repeat…</Script>
          <BigName name={p.artists[0]} className="mt-[3cqw]" />
        </Frame>
      ),
    })
  }

  for (const [src, p] of platforms) {
    if (p.artists.length >= 2) {
      slides.push({
        id: `artists-${src}`,
        bg: BG[src].list,
        duration: 7500,
        render: () => (
          <Frame stagger={0.14}>
            <Kicker>your top artists{on(src)}</Kicker>
            <Script className={src === 'spotify' ? 'text-gradient-music' : 'text-gradient-video'}>on heavy rotation</Script>
            <RankList items={asItems(p.artists)} meta={() => ''} />
          </Frame>
        ),
      })
    }
    if (p.songs.length > 0) {
      slides.push({
        id: `songs-${src}`,
        bg: 'mesh-ocean',
        duration: 7500,
        render: () => (
          <Frame stagger={0.14}>
            <Kicker>your top songs{on(src)}</Kicker>
            <Script>stuck in your head</Script>
            <RankList
              items={asItems(
                p.songs.map((s) => s.title),
                p.songs.map((s) => s.artist),
              )}
              meta={() => ''}
            />
          </Frame>
        ),
      })
    }
  }

  if (both && platforms.every(([, p]) => p.artists.length > 0)) {
    const shared = sharedArtists(r)
    slides.push({
      id: 'shared',
      bg: 'mesh-orchid',
      render: () => (
        <Frame stagger={0.2}>
          <Kicker>on both apps</Kicker>
          {shared.length > 0 ? (
            <>
              {shared.slice(0, 4).map((a) => (
                <motion.p key={a} variants={rise} className="mt-[2cqw] font-display text-[9cqw] font-bold leading-tight tracking-tight [overflow-wrap:anywhere]">
                  {a}
                </motion.p>
              ))}
              <Script className="mt-[5cqw]">loyal on every app.</Script>
            </>
          ) : (
            <>
              <BigNumber>0</BigNumber>
              <Line>artists in both top lists.</Line>
              <Script className="mt-[4cqw]">two apps, two personalities.</Script>
            </>
          )}
        </Frame>
      ),
    })
  }

  const genres = platforms.filter(([, p]) => p.genre)
  if (genres.length > 0) {
    const same = genres.length === 2 && genres[0][1].genre!.toLowerCase() === genres[1][1].genre!.toLowerCase()
    slides.push({
      id: 'genre',
      bg: 'mesh-sun',
      ink: true,
      render: () => (
        <Frame>
          <Kicker>{same || genres.length === 1 ? 'your top genre' : 'your top genres'}</Kicker>
          {(same ? genres.slice(0, 1) : genres).map(([src, p]) => (
            <div key={src}>
              <BigName name={p.genre!} className="mt-[3cqw]" />
              {genres.length === 2 && !same && <Line className="text-[4cqw] opacity-75">on {sourceName(src)}</Line>}
            </div>
          ))}
          <Script className="mt-[4cqw]">{same ? 'same on both apps.' : 'and you wear it well.'}</Script>
        </Frame>
      ),
    })
  }

  slides.push({
    id: 'outro',
    bg: 'mesh-night',
    duration: Infinity,
    render: ({ restart, share }) => <QuickOutro r={r} restart={restart} share={share} />,
  })

  return slides
}
