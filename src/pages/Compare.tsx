import { useEffect, useMemo, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { InviteButton } from '../components/compare/InviteButton'
import { ShareSheet, type ShareOption } from '../components/share/ShareSheet'
import { Button, LinkButton } from '../components/ui/Button'
import { Reveal } from '../components/ui/Reveal'
import { renderCompareCard } from '../lib/compare/card'
import { compare, decode, fromInsights, fromQuick, keepInvite, pendingInvite, type Match, type Snapshot } from '../lib/compare/snapshot'
import { num } from '../lib/format'
import { computeInsights } from '../lib/insights/compute'
import { useDatasetStore } from '../store/datasetStore'
import { useQuickStore } from '../store/quickStore'

/** /compare#<invite>: a friend's year next to yours. */
export default function Compare() {
  const { hash } = useLocation()
  const { status, dataset } = useDatasetStore()
  const quick = useQuickStore((s) => s.recap)

  const fromLink = useMemo(() => (hash.length > 1 ? decode(hash) : null), [hash])
  useEffect(() => {
    if (fromLink) keepInvite(fromLink)
  }, [fromLink])
  const them = useMemo(() => fromLink ?? pendingInvite(), [fromLink])

  // Your side: a real data export first (the year matching theirs if there is one), else Quick Mode.
  const me = useMemo<Snapshot | null>(() => {
    if (dataset && !dataset.demo && dataset.years.length) {
      const year = dataset.years.some((y) => y.year === them?.year) ? them!.year : dataset.years[0].year
      return fromInsights(computeInsights(dataset, year))
    }
    return quick ? fromQuick(quick) : null
  }, [dataset, quick, them])

  if (status === 'loading' || status === 'processing') return null

  return (
    <div className="mx-auto max-w-5xl px-5 pb-16 pt-8 sm:px-8">
      {!them ? <NoInvite me={me} /> : !me ? <Invited them={them} /> : <Result me={me} them={them} />}
    </div>
  )
}

function NoInvite({ me }: { me: Snapshot | null }) {
  return (
    <Reveal>
      <p className="eyebrow">music match</p>
      <h1 className="mt-3 font-display text-[clamp(2.6rem,7vw,4.5rem)] font-semibold leading-[0.98] tracking-tight">
        How alike is your <span className="inline-block -rotate-2 font-script text-[1.1em] font-normal tracking-normal text-gradient">taste?</span>
      </h1>
      <p className="mt-5 max-w-xl text-lg text-mute">Make your recap, send a friend the link, and see your music match.</p>
      <div className="mt-8 flex flex-wrap gap-3">
        {me ? <InviteButton snapshot={me} variant="primary" /> : <LinkButton to="/quick">Make my recap with screenshots</LinkButton>}
        {!me && (
          <LinkButton variant="ghost" to="/upload">
            Upload full history
          </LinkButton>
        )}
      </div>
    </Reveal>
  )
}

function Invited({ them }: { them: Snapshot }) {
  const who = them.name ?? 'A friend'
  return (
    <Reveal>
      <p className="eyebrow">you've been challenged</p>
      <h1 className="mt-3 font-display text-[clamp(2.6rem,7vw,4.8rem)] font-semibold leading-[0.98] tracking-tight">
        {who} wants to compare{' '}
        <span className="inline-block -rotate-2 font-script text-[1.1em] font-normal tracking-normal text-gradient">music taste.</span>
      </h1>
      <p className="mt-5 max-w-xl text-lg text-mute">
        Make your {them.year} recap and see how much you match. Takes about a minute with your Spotify Wrapped or YouTube Music Recap screenshots.
      </p>

      <div className="glass mt-8 max-w-md rounded-card p-6">
        <p className="eyebrow">{them.name ? `${them.name}'s` : 'their'} top artists</p>
        <ol className="mt-3 space-y-1.5 font-display text-lg font-semibold">
          {them.artists.slice(0, 5).map((a, n) => (
            <li key={n} className="flex gap-3">
              <span className="w-5 text-mute">{n + 1}</span>
              {/* Hidden until you make yours: that's the hook. */}
              <span className="select-none blur-[7px]" aria-hidden>
                {a}
              </span>
            </li>
          ))}
        </ol>
        <p className="mt-3 text-sm text-mute">Revealed when you make yours.</p>
      </div>

      <div className="mt-8 flex flex-wrap gap-3">
        <LinkButton to="/quick">Use my Wrapped screenshots →</LinkButton>
        <LinkButton variant="ghost" to="/upload">
          Upload full history
        </LinkButton>
      </div>
      <p className="mt-5 text-sm text-mute">100% private. Your screenshots never leave your phone.</p>
    </Reveal>
  )
}

function Result({ me, them }: { me: Snapshot; them: Snapshot }) {
  const m = useMemo(() => compare(me, them), [me, them])
  const [sharing, setSharing] = useState(false)
  const who = them.name ?? 'Them'
  const options: ShareOption[] = useMemo(
    () => [
      {
        id: 'match',
        title: 'Our match',
        text: `${them.name ? `${them.name} and I are` : 'We’re'} a ${m.score}% music match: ${m.verdict.toLowerCase()} 🎧 Compare yours`,
        make: (style) => renderCompareCard(me, them, m, { host: location.host, style }),
      },
    ],
    [me, them, m],
  )

  return (
    <>
      <Reveal>
        <p className="eyebrow">music match · {them.year}</p>
        <h1 className="mt-3 font-display text-[clamp(2.4rem,6vw,4rem)] font-semibold leading-[0.98] tracking-tight">
          You × {who}
        </h1>
        <div className="mt-6 flex flex-wrap items-end gap-x-6 gap-y-2">
          <p className="font-display text-[clamp(5rem,18vw,9rem)] font-bold leading-[0.85] tracking-tighter text-gradient">{m.score}%</p>
          <p className="pb-2 font-script text-4xl text-gradient">{m.verdict}</p>
        </div>
        <p className="mt-4 text-lg text-paper/90">{m.roast}</p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Button onClick={() => setSharing(true)}>Share our match</Button>
          <InviteButton snapshot={me} label="Compare with someone else" />
        </div>
      </Reveal>

      <Reveal className="mt-12 grid gap-4 sm:grid-cols-2">
        <Side title="You" s={me} m={m} />
        <Side title={who} s={them} m={m} />
      </Reveal>

      <p className="mt-8 text-sm text-mute">
        Highlighted: what you both have in your top 5.{' '}
        <Link to="/quick" className="text-paper underline decoration-lilac underline-offset-4">
          Edit your recap
        </Link>
      </p>
      <ShareSheet open={sharing} options={options} onClose={() => setSharing(false)} />
    </>
  )
}

const norm = (x: string) => x.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '')

function RankList({ label, items, shared }: { label: string; items: string[]; shared: Set<string> }) {
  if (!items.length) return null
  return (
    <div className="mt-5">
      <p className="eyebrow">{label}</p>
      <ol className="mt-2 space-y-1">
        {items.map((x, n) => (
          <li key={n} className={`flex gap-3 font-display font-semibold ${shared.has(norm(x)) ? 'text-gradient' : ''}`}>
            <span className="w-4 text-mute">{n + 1}</span>
            <span className="truncate">{x}</span>
          </li>
        ))}
      </ol>
    </div>
  )
}

function Side({ title, s, m }: { title: string; s: Snapshot; m: Match }) {
  const shared = new Set([...m.sharedArtists, ...m.sharedSongs].map(norm))
  return (
    <div className="glass rounded-card p-6">
      <p className="font-display text-2xl font-semibold">{title}</p>
      <div className="mt-2 flex gap-6 text-sm text-mute">
        {s.minutes && <span>{num(s.minutes)} minutes</span>}
        {s.genre && <span className={m.sameGenre ? 'text-gradient' : ''}>{s.genre}</span>}
      </div>
      <RankList label="top artists" items={s.artists} shared={shared} />
      <RankList label="top songs" items={s.songs} shared={shared} />
    </div>
  )
}
