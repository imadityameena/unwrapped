import { motion } from 'motion/react'
import { Link } from 'react-router-dom'
import { Heatmap } from '../ui/Charts'
import type { Insights } from '../../lib/insights/types'
import { WEEKDAYS, compareDuration, dayLabel, hourLabel, hours, num, pct } from '../../lib/format'
import { BigName, BigNumber, CountUp, Frame, Ghost, Kicker, Line, Pill, RankList, Script, Sparkles } from './blocks'
import { ease, pop, rise } from './motion'
import type { Slide } from './StoryPlayer'

function hourMood(h: number): string {
  if (h < 5) return 'the night shift.'
  if (h < 10) return 'early riser energy.'
  if (h < 17) return 'the daytime grind.'
  if (h < 21) return 'golden-hour sessions.'
  return 'late-night loops.'
}

/* ---------- The story ---------- */

/** Turns a year of insights into slides. Slides without data are left out. */
const OUTRO_CTA =
  'rounded-full bg-signature px-6 py-[3.6cqw] text-center font-display text-[4.4cqw] font-semibold text-ink shadow-[0_10px_40px_-10px] shadow-lilac/60 transition active:scale-[0.97]'

export function buildSlides(i: Insights): Slide[] {
  const { music, video, time, split, personality, has } = i
  const slides: Slide[] = []
  const top = music.topArtists[0]

  slides.push({
    id: 'intro',
    bg: 'mesh-night',
    duration: 5000,
    render: () => (
      <Frame>
        <Sparkles />
        <Kicker>unwrapped presents</Kicker>
        <motion.p variants={pop} className="origin-left font-display text-[34cqw] font-bold leading-[0.9] tracking-tighter text-gradient">
          {i.year}
        </motion.p>
        <Script className="-rotate-2">was a lot.</Script>
        <Line className="mt-[4cqw] max-w-[70cqw] text-[4.6cqw] font-medium opacity-80">
          Everything you {[has.music && 'listened to', has.video && 'watched'].filter(Boolean).join(' and ')}, in one story.
        </Line>
        <motion.p variants={rise} className="absolute bottom-[10cqw] left-[9cqw] font-mono text-[3cqw] uppercase tracking-[0.24em] opacity-60">
          tap to continue →
        </motion.p>
      </Frame>
    ),
  })

  if (music.ms > 0) {
    slides.push({
      id: 'minutes',
      bg: 'mesh-music',
      ink: true,
      render: () => (
        <Frame>
          <Kicker>this year you listened for</Kicker>
          <BigNumber>
            <CountUp value={music.ms / 60_000} />
          </BigNumber>
          <Line className="text-[7cqw]">minutes</Line>
          <Script className="mt-[3cqw]">{compareDuration(music.ms)}.</Script>
          {music.podcastMs > 60 * 60_000 && <Line className="mt-[4cqw] text-[4cqw] font-medium opacity-75">including {hours(music.podcastMs)} hours of podcasts</Line>}
        </Frame>
      ),
    })
  }

  if (top) {
    slides.push({
      id: 'top-artist',
      bg: 'mesh-sunset',
      ink: true,
      duration: 7500,
      render: () => (
        <Frame stagger={0.35}>
          <Ghost>1</Ghost>
          <Kicker>your #1 artist</Kicker>
          <Script>the one on every playlist…</Script>
          <BigName name={top.name} className="mt-[3cqw]" />
          <motion.div variants={rise} className="mt-[6cqw] flex flex-wrap gap-[2cqw]">
            <Pill>{num(top.plays)} plays</Pill>
            <Pill>{hours(top.ms)} hours</Pill>
            {music.streams > 0 && <Pill>{pct(top.plays / music.streams)} of your streams</Pill>}
          </motion.div>
        </Frame>
      ),
    })
  }

  if (music.topArtists.length >= 3) {
    slides.push({
      id: 'top-artists',
      bg: 'mesh-night',
      duration: 8000,
      render: () => (
        <Frame stagger={0.14}>
          <Kicker>your top artists</Kicker>
          <Script className="text-gradient-music">on heavy rotation</Script>
          <RankList items={music.topArtists} meta={(a) => `${hours(a.ms)} hrs`} />
          <Line className="mt-[6cqw] text-[3.8cqw] font-medium opacity-70">
            out of {num(music.uniqueArtists)} artists you played this year
          </Line>
        </Frame>
      ),
    })
  }

  if (music.topSongs.length >= 3) {
    slides.push({
      id: 'top-songs',
      bg: 'mesh-ocean',
      duration: 8000,
      render: () => (
        <Frame stagger={0.14}>
          <Kicker>your top songs</Kicker>
          <Script>stuck in your head</Script>
          <RankList items={music.topSongs} meta={(s) => `${num(s.plays)}×`} />
        </Frame>
      ),
    })
  }

  if (music.onRepeat && music.onRepeat.plays >= 5) {
    const r = music.onRepeat
    slides.push({
      id: 'on-repeat',
      bg: 'mesh-sun',
      ink: true,
      render: () => (
        <Frame>
          <Kicker>{dayLabel(r.day)}</Kicker>
          <BigNumber>
            <CountUp value={r.plays} duration={1.2} />×
          </BigNumber>
          <Line className="mt-[2cqw]">
            you played “{r.title}” by {r.artist}
          </Line>
          <Script className="mt-[3cqw]">on the same day. you okay?</Script>
        </Frame>
      ),
    })
  }

  if (music.topPodcasts.length > 0) {
    const [show, ...rest] = music.topPodcasts
    slides.push({
      id: 'podcast',
      bg: 'mesh-orchid',
      render: () => (
        <Frame>
          <Kicker>your podcast of the year</Kicker>
          <BigName name={show.name} className="mt-[3cqw]" />
          <Script className="mt-[3cqw]">{hours(show.ms)} hours in your ears.</Script>
          {rest.length > 0 && (
            <Line className="mt-[5cqw] text-[4cqw] font-medium opacity-80">
              Also on: {rest.slice(0, 3).map((p) => p.name).join(', ')}
            </Line>
          )}
        </Frame>
      ),
    })
  }

  if (time.peakHour !== null) {
    const peak = time.peakHour
    slides.push({
      id: 'time',
      bg: 'mesh-night',
      duration: 7500,
      render: () => (
        <Frame>
          <Kicker>your peak hour</Kicker>
          <BigNumber>
            <span className="text-gradient">{hourLabel(peak)}</span>
          </BigNumber>
          <Script>{hourMood(peak)}</Script>
          <Line className="mt-[2cqw] text-[4.4cqw] font-medium opacity-80">
            {time.peakWeekday !== null && <>Busiest on {WEEKDAYS[time.peakWeekday]}s. </>}
            {time.nightShare >= 0.08 && <>{pct(time.nightShare)} of it after midnight.</>}
          </Line>
          <motion.div variants={rise} className="mt-[6cqw]">
            <Heatmap values={time.heatmap} color="var(--color-lilac)" />
          </motion.div>
        </Frame>
      ),
    })
  }

  if (has.video && video.watches > 0) {
    slides.push({
      id: 'videos',
      bg: 'mesh-video',
      ink: true,
      render: () => (
        <Frame>
          <Kicker>over on youtube, you watched</Kicker>
          <BigNumber>
            <CountUp value={video.watches} />
          </BigNumber>
          <Line className="text-[7cqw]">videos</Line>
          <Script className="mt-[3cqw]">
            {video.estimated ? 'about ' : ''}
            {hours(video.ms)} hours of screen time.
          </Script>
          <Line className="mt-[3cqw] text-[4cqw] font-medium opacity-75">{num(video.uniqueVideos)} different videos</Line>
        </Frame>
      ),
    })
  }

  if (video.topCreators.length >= 3) {
    slides.push({
      id: 'creators',
      bg: 'mesh-ember',
      duration: 8000,
      render: () => (
        <Frame stagger={0.14}>
          <Kicker>your top creators</Kicker>
          <Script className="text-gradient-video">your daily dose</Script>
          <RankList items={video.topCreators} meta={(c) => `${num(c.plays)} videos`} />
        </Frame>
      ),
    })
  }

  if (video.bingeDay && video.bingeDay.watches >= 10) {
    const b = video.bingeDay
    slides.push({
      id: 'binge',
      bg: 'mesh-video',
      ink: true,
      render: () => (
        <Frame>
          <Kicker>{dayLabel(b.day)}</Kicker>
          <BigNumber>
            <CountUp value={b.watches} duration={1.2} />
          </BigNumber>
          <Line>videos in a single day.</Line>
          <Script className="mt-[3cqw]">a personal best. (worst?)</Script>
        </Frame>
      ),
    })
  }

  if (split) {
    const listen = split.listenShare
    const verdict = listen >= 0.6 ? 'Team ears.' : listen <= 0.4 ? 'Team eyes.' : 'Perfectly balanced.'
    slides.push({
      id: 'split',
      bg: 'mesh-night',
      render: () => (
        <Frame>
          <Kicker>ears vs eyes</Kicker>
          <Script className="text-[13cqw] text-gradient">{verdict}</Script>
          <div className="mt-[6cqw] flex flex-col gap-[4cqw]">
            {[
              { label: 'Listening', ms: split.listenMs, share: listen, color: 'bg-music' },
              { label: 'Watching', ms: split.watchMs, share: 1 - listen, color: 'bg-video' },
            ].map((row, n) => (
              <motion.div key={row.label} variants={rise}>
                <div className="flex items-baseline justify-between font-display text-[4.6cqw] font-semibold">
                  <span>{row.label}</span>
                  <span className="font-mono text-[3.4cqw] opacity-80">
                    {hours(row.ms)} hrs · {pct(row.share)}
                  </span>
                </div>
                <div className="mt-[1.6cqw] h-[4cqw] overflow-hidden rounded-full bg-white/10">
                  <motion.div
                    className={`h-full origin-left rounded-full ${row.color}`}
                    initial={{ scaleX: 0 }}
                    animate={{ scaleX: Math.max(0.02, row.share) }}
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

  if (i.crossover.length > 0) {
    const fans = i.crossover.slice(0, 3)
    slides.push({
      id: 'crossover',
      bg: 'mesh-orchid',
      render: () => (
        <Frame stagger={0.2}>
          <Kicker>streamed it, then watched it</Kicker>
          {fans.map((f) => (
            <motion.div key={f.artist} variants={rise} className="mt-[3cqw]">
              <p className="font-display text-[8cqw] font-bold leading-tight tracking-tight [overflow-wrap:anywhere]">{f.artist}</p>
              <p className="font-mono text-[3.2cqw] opacity-80">
                {num(f.streams)} streams · {num(f.videos)} videos
              </p>
            </motion.div>
          ))}
          <Script className="mt-[5cqw]">true fan behaviour.</Script>
        </Frame>
      ),
    })
  }

  if (personality) {
    slides.push({
      id: 'personality',
      bg: 'mesh-sunset',
      ink: true,
      duration: 9000,
      render: () => (
        <Frame stagger={0.45}>
          <Sparkles />
          <Kicker>so, who were you this year?</Kicker>
          <Line className="mt-[4cqw] text-[6cqw]">You are…</Line>
          <motion.p variants={pop} className="origin-left font-script text-[17cqw] leading-[1.05]">
            {personality.name}
          </motion.p>
          <Line className="mt-[2cqw]">{personality.tagline}</Line>
          <motion.p variants={rise} className="mt-[6cqw] rounded-[5cqw] bg-ink/15 p-[5cqw] text-[3.8cqw] font-medium backdrop-blur">
            {personality.reason}
          </motion.p>
        </Frame>
      ),
    })
  }

  slides.push({
    id: 'outro',
    bg: 'mesh-night',
    duration: Infinity,
    render: ({ restart, close, share }) => {
      const stats = [
        music.ms > 0 && { label: 'minutes listened', value: num(music.ms / 60_000) },
        top && { label: 'top artist', value: top.name },
        video.watches > 0 && { label: 'videos watched', value: num(video.watches) },
        personality && { label: 'you are', value: personality.name },
      ].filter((s): s is { label: string; value: string } => Boolean(s))
      return (
        <Frame stagger={0.15}>
          <Sparkles />
          <Script>that was your</Script>
          <motion.p variants={pop} className="origin-left font-display text-[24cqw] font-bold leading-[0.9] tracking-tighter text-gradient">
            {i.year}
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
            {share ? (
              <button type="button" onClick={share} className={OUTRO_CTA}>
                Share your year
              </button>
            ) : (
              <Link to={`/share?year=${i.year}`} className={OUTRO_CTA}>
                Get your share cards
              </Link>
            )}
            <div className="grid grid-cols-2 gap-[2.5cqw]">
              <button
                type="button"
                onClick={close}
                className="rounded-full border border-white/20 bg-white/5 px-4 py-[3.2cqw] font-display text-[3.8cqw] font-semibold backdrop-blur transition hover:bg-white/10 active:scale-[0.97]"
              >
                All your stats
              </button>
              <button
                type="button"
                onClick={restart}
                className="rounded-full border border-white/20 bg-white/5 px-4 py-[3.2cqw] font-display text-[3.8cqw] font-semibold backdrop-blur transition hover:bg-white/10 active:scale-[0.97]"
              >
                ↺ Watch again
              </button>
            </div>
          </motion.div>
        </Frame>
      )
    },
  })

  return slides
}
