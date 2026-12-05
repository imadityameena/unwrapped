import { motion } from 'motion/react'
import type { ReactNode } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { LinkButton } from '../components/ui/Button'
import { Marquee, Sparkle, SpinningSticker, Squiggle } from '../components/ui/Decor'
import { Reveal } from '../components/ui/Reveal'
import { Tile } from '../components/ui/Tile'
import { useDatasetStore } from '../store/datasetStore'

function PreviewCard({
  className,
  rotate,
  delay = 0,
  children,
}: {
  className: string
  rotate: number
  delay?: number
  children: ReactNode
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 40, rotate: 0 }}
      animate={{ opacity: 1, y: 0, rotate }}
      whileHover={{ y: -8, rotate: 0, scale: 1.04, zIndex: 20 }}
      transition={{ type: 'spring', stiffness: 120, damping: 16, delay }}
      className={`relative aspect-[9/16] w-40 shrink-0 overflow-hidden rounded-[1.6rem] p-4 shadow-[0_30px_60px_-20px_rgb(0_0_0/0.7)] ring-1 ring-white/15 sm:w-48 lg:w-44 xl:w-48 ${className}`}
    >
      {/* Soft top sheen */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-1/3 bg-gradient-to-b from-white/25 to-transparent" />
      <div className="relative">{children}</div>
      <p className="absolute bottom-3 left-4 font-script text-base opacity-70">unwrapped</p>
    </motion.div>
  )
}

const MARQUEE = [
  { text: 'Every song' },
  { text: 'late-night rabbit holes', script: true },
  { text: 'Every video' },
  { text: 'songs on repeat', script: true },
  { text: 'One recap' },
  { text: 'your secret obsessions', script: true },
  { text: '100% private' },
  { text: 'main character energy', script: true },
]

const TILT = ['-rotate-[1.5deg]', 'rotate-[1deg] sm:translate-y-6', '-rotate-[0.75deg]']

const STEPS = [
  { n: '01', title: 'Grab your Wrapped', body: 'Screenshot your Spotify Wrapped or YouTube Music Recap. For the full story, request your data export too.' },
  { n: '02', title: 'Drop them here', body: 'Screenshots or zips, read inside your browser. Nothing is uploaded.' },
  { n: '03', title: 'Share & compare', body: 'Watch your story, post it to your Instagram story, and see how your taste matches your friends’.' },
]

export default function Landing() {
  const loadDemo = useDatasetStore((s) => s.loadDemo)
  const navigate = useNavigate()
  return (
    <>
      <section className="relative mx-auto grid max-w-6xl grid-cols-1 items-center gap-14 px-5 pb-20 pt-10 sm:px-8 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] lg:gap-8 lg:pt-20">
        <div>
          <span className="glass inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-medium text-paper/90">
            <span className="h-1.5 w-1.5 rounded-full bg-music shadow-[0_0_10px] shadow-music" />
            Wrapped season ✦ Spotify + YouTube, together
          </span>
          <h1 className="relative mt-7 font-display text-[clamp(2.9rem,7.2vw,5.4rem)] font-semibold leading-[0.95] tracking-tight">
            Your whole year,
            <br />
            <span className="relative -ml-1 inline-block -rotate-3 whitespace-nowrap font-script text-[1.25em] font-normal leading-[1.1] tracking-normal">
              <span className="text-gradient">one story.</span>
              <Squiggle className="absolute -bottom-1 left-[4%] h-4 w-[92%]" />
              <Sparkle className="absolute -right-8 -top-2 size-7 animate-twinkle text-sun" />
              <Sparkle className="absolute -right-12 top-9 size-4 animate-twinkle text-rose [animation-delay:-1.3s]" />
            </span>
          </h1>
          <p className="mt-6 max-w-md text-lg text-mute">
            Got your Spotify Wrapped or YouTube Music Recap? Drop in the screenshots and get one combined story in about a minute.
          </p>
          <div className="mt-9 flex flex-wrap gap-3">
            <LinkButton to="/quick">
              Start with screenshots <span className="transition-transform duration-300 group-hover:translate-x-1">→</span>
            </LinkButton>
            <LinkButton variant="ghost" to="/upload">
              I have my data export
            </LinkButton>
          </div>
          <p className="mt-5 text-sm text-mute">
            New:{' '}
            <Link to="/compare" className="text-paper underline decoration-lilac underline-offset-4">
              compare your music taste with a friend
            </Link>
            . Or{' '}
            <button
              type="button"
              onClick={() => {
                loadDemo()
                navigate('/recap')
              }}
              className="text-paper underline decoration-lilac underline-offset-4"
            >
              try it with sample data
            </button>
            .
          </p>
          <p className="mt-5 flex items-center gap-2 text-sm text-mute">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-music opacity-60" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-music" />
            </span>
            Processed in your browser. Nothing is uploaded to a server.
          </p>
        </div>

        <div className="relative flex justify-center gap-3 sm:gap-4 lg:-space-x-6 lg:gap-0 lg:justify-end">
          <SpinningSticker
            text="processed in your browser ✦ 100% private ✦ "
            className="absolute -top-10 left-2 z-10 -rotate-12 sm:-left-6 lg:-top-6"
          >
            <span className="font-script text-2xl leading-none">yours</span>
          </SpinningSticker>
          <div className="mt-10 animate-float">
            <PreviewCard rotate={-6} className="mesh-music text-ink">
              <p className="font-display text-xs font-semibold uppercase tracking-wide">This year you spent</p>
              <p className="mt-6 font-display text-6xl font-bold leading-none">412</p>
              <p className="font-script text-3xl leading-tight">hours</p>
              <p className="mt-3 text-[11px] leading-snug">That's 26 flights from Mumbai to New York.</p>
            </PreviewCard>
          </div>
          <div className="animate-float [animation-delay:-2.3s]">
            <PreviewCard rotate={3} delay={0.08} className="mesh-night text-paper">
              <p className="font-display text-xs font-semibold uppercase tracking-wide text-mute">The Split</p>
              <div className="mt-6 flex h-40 gap-2">
                <div className="flex flex-[62] flex-col justify-end rounded-xl bg-gradient-to-t from-music-deep to-music p-2 text-ink">
                  <span className="font-display text-2xl font-bold">62%</span>
                  <span className="text-[10px] font-medium">listening</span>
                </div>
                <div className="flex flex-[38] flex-col justify-end rounded-xl bg-gradient-to-t from-video to-peach p-2 text-ink">
                  <span className="font-display text-2xl font-bold">38%</span>
                  <span className="text-[10px] font-medium">watching</span>
                </div>
              </div>
            </PreviewCard>
          </div>
          <div className="mt-20 hidden animate-float [animation-delay:-4.6s] sm:block">
            <PreviewCard rotate={-2} delay={0.16} className="mesh-sunset text-paper">
              <p className="font-display text-xs font-semibold uppercase tracking-wide">You are</p>
              <p className="mt-5 font-script text-[2.1rem] leading-[1.02]">The Midnight Rabbit-Holer</p>
              <p className="mt-3 text-[11px] leading-snug opacity-90">41% of your videos started after midnight.</p>
            </PreviewCard>
          </div>
        </div>
      </section>

      <div className="relative -mx-4 my-6 -rotate-2">
        <Marquee items={MARQUEE} className="bg-signature text-ink shadow-[0_20px_60px_-20px] shadow-lilac/60" />
      </div>

      <Bento />

      <section className="relative mx-auto max-w-6xl px-5 py-16 sm:px-8">
        <Reveal>
          <p className="eyebrow">02 — how it works</p>
          <h2 className="mt-3 font-display text-4xl font-semibold tracking-tight sm:text-5xl">
            How it <span className="font-script font-normal text-gradient">works</span>
          </h2>
        </Reveal>
        <div className="mt-10 grid gap-4 sm:grid-cols-3">
          {STEPS.map((s, i) => (
            <Reveal key={s.n} delay={i * 0.1}>
              <div
                className={`spotlight glass gradient-border h-full rounded-card p-6 transition duration-300 hover:-translate-y-1 hover:rotate-0 ${TILT[i]}`}
              >
                <p className="font-script text-6xl leading-none text-gradient">{s.n}</p>
                <h3 className="mt-4 font-display text-xl font-semibold">{s.title}</h3>
                <p className="mt-2 text-sm text-mute">{s.body}</p>
              </div>
            </Reveal>
          ))}
        </div>
        <p className="mt-8 text-sm text-mute">
          Data exports take a while to arrive.{' '}
          <Link to="/guide" className="text-paper underline decoration-lilac underline-offset-4">
            Request yours today
          </Link>
          .
        </p>
      </section>

      <Reveal className="relative mx-auto max-w-6xl px-5 py-16 sm:px-8">
        <p className="eyebrow mb-4">03 — privacy</p>
        <div className="spotlight glass gradient-border relative overflow-hidden rounded-card p-8 sm:p-12">
          <div aria-hidden className="blob absolute -right-20 -top-20 h-64 w-64 bg-lilac/30" />
          <span className="absolute right-6 top-6 hidden rotate-6 rounded-xl bg-rose px-3 py-1.5 font-script text-2xl text-ink shadow-lg shadow-rose/40 sm:block">
            no servers!
          </span>
          <h2 className="relative max-w-2xl font-display text-3xl font-semibold tracking-tight sm:text-4xl">
            Your history stays <span className="font-script font-normal text-gradient">on your device.</span>
          </h2>
          <p className="relative mt-4 max-w-2xl text-mute">
            Your files are read and analysed inside this browser tab. We don't have accounts, we don't store uploads, and we can't
            see what you listen to.{' '}
            <Link to="/privacy" className="text-paper underline decoration-lilac underline-offset-4">
              Read how it works
            </Link>
            .
          </p>
        </div>
      </Reveal>
    </>
  )
}

/** Deterministic pseudo-random 0..1, so the demo heatmap looks the same every render. */
const noise = (i: number) => {
  const x = Math.sin(i * 12.9898) * 43758.5453
  return x - Math.floor(x)
}

/** Illustrative activity: quiet mornings, busy evenings, a late-night spike. */
const HEAT = Array.from({ length: 7 * 24 }, (_, i) => {
  const hour = i % 24
  const base = hour < 7 ? 0.08 : hour < 12 ? 0.25 : hour < 18 ? 0.45 : 0.8
  return Math.min(1, base * (0.55 + noise(i) * 0.9) + (hour >= 23 || hour <= 1 ? 0.3 : 0))
})

// All names below are made up: the landing page only shows what the recap looks like.
const TOP_ARTISTS = [
  { name: 'Lunar Static', meta: '1,204 plays · 61 hrs', mesh: 'mesh-music' },
  { name: 'The Velvet Hours', meta: '981 plays · 48 hrs', mesh: 'mesh-sunset' },
  { name: 'Kiri & the Comets', meta: '766 plays · 37 hrs', mesh: 'mesh-night ring-1 ring-white/10' },
  { name: 'Paper Planets', meta: '612 plays · 29 hrs', mesh: 'bg-gradient-to-br from-sky to-violet' },
]
const TOP_SONGS = ['Neon Lullaby', 'Slow Burn Summer', 'Static Hearts']
const TOP_CREATORS = [
  { name: 'Byte Kitchen', meta: '214 videos' },
  { name: 'Orbit Explained', meta: '167 videos' },
  { name: 'Late Night Lofi', meta: '139 videos' },
]


function RankList({ items, tone }: { items: { name: string; meta?: string }[]; tone: 'music' | 'video' }) {
  return (
    <ol className="mt-4 space-y-2.5">
      {items.map((it, i) => (
        <li key={it.name} className="flex items-baseline gap-3">
          <span
            className={`w-5 font-script text-2xl leading-none ${tone === 'music' ? 'text-gradient-music' : 'text-gradient-video'}`}
          >
            {i + 1}
          </span>
          <span className="min-w-0 flex-1 truncate font-display font-semibold">{it.name}</span>
          {it.meta && <span className="shrink-0 text-xs text-mute">{it.meta}</span>}
        </li>
      ))}
    </ol>
  )
}

/** "What you'll find out": a bento grid of every insight the recap covers, with made-up example data. */
function Bento() {
  return (
    <section className="relative mx-auto max-w-6xl px-5 py-20 sm:px-8">
      <Reveal>
        <p className="eyebrow">01 — what you'll find out</p>
        <h2 className="mt-3 max-w-3xl font-display text-4xl font-semibold tracking-tight sm:text-5xl">
          The stuff your apps <span className="font-script font-normal text-gradient">never tell you.</span>
        </h2>
        <p className="mt-4 max-w-xl text-mute">
          Every card below is in your recap, built from your own history. These use made-up examples.
        </p>
      </Reveal>

      <div className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {/* Top artists — the hero tile */}
        <Reveal className="sm:col-span-2 lg:row-span-2">
          <Tile>
            <p className="eyebrow">Top artists</p>
            <p className="mt-2 font-display text-2xl font-semibold">
              Your <span className="font-script text-3xl font-normal text-gradient">ranked</span> year
            </p>
            <ol className="mt-6 space-y-3">
              {TOP_ARTISTS.map((a, i) => (
                <li key={a.name} className="flex items-center gap-4 rounded-2xl bg-white/[0.04] p-3 ring-1 ring-white/5">
                  <span className={`w-6 font-script text-4xl leading-none ${i === 0 ? 'text-gradient' : 'text-mute'}`}>
                    {i + 1}
                  </span>
                  <span className={`size-11 shrink-0 rounded-xl ${a.mesh}`} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-display font-semibold">{a.name}</span>
                    <span className="text-xs text-mute">{a.meta}</span>
                  </span>
                </li>
              ))}
            </ol>
          </Tile>
        </Reveal>

        {/* Minutes listened */}
        <Reveal delay={0.06}>
          <Tile className="mesh-music text-ink">
            <p className="font-mono text-[0.72rem] uppercase tracking-[0.22em] text-ink/70">Minutes listened</p>
            <p className="mt-4 font-display text-5xl font-bold tracking-tight">48,920</p>
            <p className="mt-1 font-script text-2xl">that's 34 days</p>
          </Tile>
        </Reveal>

        {/* Hours watched */}
        <Reveal delay={0.12}>
          <Tile className="mesh-sunset text-ink">
            <p className="font-mono text-[0.72rem] uppercase tracking-[0.22em] text-ink/70">Hours watched</p>
            <p className="mt-4 font-display text-5xl font-bold tracking-tight">612</p>
            <p className="mt-1 font-script text-2xl">across 4,301 videos</p>
          </Tile>
        </Reveal>

        {/* Binge heatmap */}
        <Reveal delay={0.08} className="sm:col-span-2">
          <Tile>
            <div className="flex items-baseline justify-between gap-4">
              <p className="eyebrow">When you binge</p>
              <p className="font-script text-2xl text-gradient">peak: 11pm</p>
            </div>
            <div className="mt-4 grid grid-cols-[repeat(24,minmax(0,1fr))] gap-[3px]">
              {HEAT.map((v, i) => (
                <span
                  key={i}
                  className="aspect-square rounded-[3px]"
                  style={{
                    background: `color-mix(in oklab, var(--color-rose) ${Math.round(v * 100)}%, rgb(255 255 255 / 0.04))`,
                  }}
                />
              ))}
            </div>
            <div className="mt-2 flex justify-between font-mono text-[10px] text-mute">
              <span>12am</span>
              <span>6am</span>
              <span>12pm</span>
              <span>6pm</span>
              <span>11pm</span>
            </div>
          </Tile>
        </Reveal>

        {/* Top songs */}
        <Reveal>
          <Tile>
            <p className="eyebrow">Top songs</p>
            <RankList items={TOP_SONGS.map((name) => ({ name }))} tone="music" />
          </Tile>
        </Reveal>

        {/* Top creators */}
        <Reveal delay={0.06}>
          <Tile>
            <p className="eyebrow">Top creators</p>
            <RankList items={TOP_CREATORS} tone="video" />
          </Tile>
        </Reveal>

        {/* Personality */}
        <Reveal delay={0.12}>
          <Tile className="mesh-night">
            <p className="eyebrow">Your type</p>
            <p className="mt-3 font-script text-4xl leading-[1.05] text-gradient">The Night Owl</p>
            <p className="mt-2 text-sm text-mute">One of 12 personalities, built from both apps.</p>
          </Tile>
        </Reveal>

        {/* Listen vs watch */}
        <Reveal delay={0.18}>
          <Tile>
            <p className="eyebrow">Listen vs watch</p>
            <p className="mt-3 font-display text-5xl font-bold tracking-tight">
              <span className="text-gradient-music">62</span>
              <span className="text-mute">/</span>
              <span className="text-gradient-video">38</span>
            </p>
            <div className="mt-4 flex h-2 overflow-hidden rounded-full">
              <span className="w-[62%] bg-gradient-to-r from-music to-sky" />
              <span className="w-[38%] bg-gradient-to-r from-peach to-rose" />
            </div>
            <p className="mt-3 text-sm text-mute">Only possible with both exports.</p>
          </Tile>
        </Reveal>

        {/* Longest streak */}
        <Reveal>
          <Tile>
            <p className="eyebrow">Longest streak</p>
            <p className="mt-3 font-display text-5xl font-bold tracking-tight">
              47 <span className="font-script text-3xl font-normal text-gradient">days</span>
            </p>
            <div className="mt-4 flex flex-wrap gap-1">
              {Array.from({ length: 14 }, (_, i) => (
                <span key={i} className={`size-2.5 rounded-full ${i < 11 ? 'bg-music' : 'bg-white/10'}`} />
              ))}
            </div>
            <p className="mt-3 text-sm text-mute">Days in a row with music on.</p>
          </Tile>
        </Reveal>

        {/* On repeat */}
        <Reveal delay={0.06}>
          <Tile>
            <p className="eyebrow">On repeat</p>
            <p className="mt-3 font-display text-xl font-semibold">Neon Lullaby</p>
            <p className="mt-1 font-script text-3xl text-gradient">23 times in one day</p>
            <p className="mt-2 text-sm text-mute">March 14. We won't ask.</p>
          </Tile>
        </Reveal>

        {/* Share cards */}
        <Reveal delay={0.12} className="sm:col-span-2">
          <Tile className="flex items-center gap-6">
            <div className="min-w-0 flex-1">
              <p className="eyebrow">Share cards</p>
              <p className="mt-3 font-display text-2xl font-semibold">
                Made for your <span className="font-script text-3xl font-normal text-gradient">stories.</span>
              </p>
              <p className="mt-2 text-sm text-mute">Every highlight as a 9:16 card, ready for Instagram.</p>
            </div>
            <div className="relative hidden h-36 w-40 shrink-0 sm:block">
              <span className="mesh-night absolute left-2 top-3 h-32 w-[4.5rem] -rotate-12 rounded-xl ring-1 ring-white/15" />
              <span className="mesh-sunset absolute left-12 top-0 h-32 w-[4.5rem] rotate-3 rounded-xl ring-1 ring-white/15" />
              <span className="mesh-music absolute left-[5.5rem] top-4 h-32 w-[4.5rem] rotate-12 rounded-xl ring-1 ring-white/15" />
            </div>
          </Tile>
        </Reveal>
      </div>
    </section>
  )
}
