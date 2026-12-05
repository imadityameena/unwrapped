import { motion } from 'motion/react'
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { LinkButton, Button } from '../components/ui/Button'

function PreviewCard({ className, rotate, children }: { className: string; rotate: number; children: ReactNode }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 40, rotate: 0 }}
      animate={{ opacity: 1, y: 0, rotate }}
      transition={{ type: 'spring', stiffness: 120, damping: 16 }}
      className={`relative aspect-[9/16] w-44 shrink-0 overflow-hidden rounded-[1.4rem] p-4 shadow-2xl shadow-black/60 sm:w-52 ${className}`}
    >
      {children}
      <p className="absolute bottom-3 left-4 font-display text-[10px] font-medium tracking-wide opacity-60">unwrapped</p>
    </motion.div>
  )
}

const STEPS = [
  { n: '01', title: 'Request your data', body: 'Ask Spotify and Google for your history. We show you exactly where to click.' },
  { n: '02', title: 'Drop the zips here', body: 'Upload them as-is. Everything is read inside your browser.' },
  { n: '03', title: 'Watch your story', body: 'One combined recap of what you played and watched, plus cards to share.' },
]

export default function Landing() {
  return (
    <>
      {/* Background blobs */}
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-0 overflow-hidden">
        <div className="blob absolute -left-32 top-10 h-96 w-96 bg-music/30" />
        <div className="blob absolute -right-24 top-64 h-[28rem] w-[28rem] bg-video/30" />
        <div className="blob absolute left-1/3 top-[36rem] h-80 w-80 bg-violet/25" />
      </div>

      <section className="relative mx-auto grid max-w-6xl items-center gap-14 px-5 pb-20 pt-8 sm:px-8 lg:grid-cols-[1.1fr_1fr] lg:pt-16">
        <div>
          <span className="inline-block -rotate-2 rounded-full bg-sun px-3 py-1 font-display text-xs font-semibold text-ink">
            Spotify + YouTube, finally together
          </span>
          <h1 className="mt-6 font-display text-[clamp(3rem,9vw,6.5rem)] font-semibold leading-[0.9] tracking-tight">
            Your whole year, <span className="text-gradient">one story.</span>
          </h1>
          <p className="mt-6 max-w-md text-lg text-mute">
            Every song. Every video. One recap. See what you played, what you watched, and what that says about you.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <LinkButton to="/upload">Get started</LinkButton>
            <Button variant="ghost" disabled title="Coming soon">
              Try with sample data
            </Button>
          </div>
          <p className="mt-6 flex items-center gap-2 text-sm text-mute">
            <span className="inline-block h-2 w-2 rounded-full bg-music" />
            Processed in your browser. Nothing is uploaded to a server.
          </p>
        </div>

        <div className="flex justify-center gap-3 sm:gap-4 lg:justify-end">
          <PreviewCard rotate={-6} className="mt-10 bg-gradient-to-b from-music to-music-deep text-ink">
            <p className="font-display text-xs font-semibold uppercase">This year you spent</p>
            <p className="mt-6 font-display text-5xl font-bold leading-none">412</p>
            <p className="font-display text-lg font-semibold">hours</p>
            <p className="mt-3 text-[11px] leading-snug">That's 26 flights from Mumbai to New York.</p>
          </PreviewCard>
          <PreviewCard rotate={3} className="bg-ink-3 text-paper ring-1 ring-line">
            <p className="font-display text-xs font-semibold uppercase text-mute">The Split</p>
            <div className="mt-6 flex h-40 gap-2">
              <div className="flex flex-[62] flex-col justify-end rounded-xl bg-music p-2 text-ink">
                <span className="font-display text-2xl font-bold">62%</span>
                <span className="text-[10px]">listening</span>
              </div>
              <div className="flex flex-[38] flex-col justify-end rounded-xl bg-video p-2 text-ink">
                <span className="font-display text-2xl font-bold">38%</span>
                <span className="text-[10px]">watching</span>
              </div>
            </div>
          </PreviewCard>
          <PreviewCard rotate={-2} className="mt-20 hidden bg-gradient-to-br from-violet to-video text-paper sm:block">
            <p className="font-display text-xs font-semibold uppercase">You are</p>
            <p className="mt-6 font-display text-3xl font-bold leading-[0.95]">The Midnight Rabbit-Holer</p>
            <p className="mt-3 text-[11px] leading-snug opacity-90">41% of your videos started after midnight.</p>
          </PreviewCard>
        </div>
      </section>

      <section className="relative mx-auto max-w-6xl px-5 py-16 sm:px-8">
        <h2 className="font-display text-4xl font-semibold tracking-tight sm:text-5xl">How it works</h2>
        <div className="mt-10 grid gap-4 sm:grid-cols-3">
          {STEPS.map((s) => (
            <div key={s.n} className="rounded-card border border-line bg-ink-2 p-6">
              <p className="font-display text-5xl font-bold text-ink-3 [-webkit-text-stroke:1px_var(--color-line)]">{s.n}</p>
              <h3 className="mt-4 font-display text-xl font-semibold">{s.title}</h3>
              <p className="mt-2 text-sm text-mute">{s.body}</p>
            </div>
          ))}
        </div>
        <p className="mt-8 text-sm text-mute">
          Data exports take a while to arrive.{' '}
          <Link to="/guide" className="text-paper underline underline-offset-4">
            Request yours today
          </Link>
          .
        </p>
      </section>

      <section className="relative mx-auto max-w-6xl px-5 py-16 sm:px-8">
        <div className="rounded-card border border-line bg-ink-2 p-8 sm:p-12">
          <h2 className="max-w-2xl font-display text-3xl font-semibold tracking-tight sm:text-4xl">
            Your history stays on your device.
          </h2>
          <p className="mt-4 max-w-2xl text-mute">
            Your files are read and analysed inside this browser tab. We don't have accounts, we don't store uploads,
            and we can't see what you listen to.{' '}
            <Link to="/privacy" className="text-paper underline underline-offset-4">
              Read how it works
            </Link>
            .
          </p>
        </div>
      </section>
    </>
  )
}
