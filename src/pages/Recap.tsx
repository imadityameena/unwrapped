import { useMemo, useState, type ReactNode } from 'react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { InviteButton } from '../components/compare/InviteButton'
import { ShareSheet } from '../components/share/ShareSheet'
import { Button, LinkButton } from '../components/ui/Button'
import { Heatmap, MonthBars } from '../components/ui/Charts'
import { Sparkle } from '../components/ui/Decor'
import { Reveal } from '../components/ui/Reveal'
import { Tile, TileLabel } from '../components/ui/Tile'
import { computeInsights } from '../lib/insights/compute'
import type { Insights, RankItem } from '../lib/insights/types'
import { WEEKDAYS, compareDuration, dayLabel, hourLabel, hours, minutes, num, pct } from '../lib/format'
import { fromInsights, pendingInvite } from '../lib/compare/snapshot'
import { cardOptions } from '../lib/share/options'
import { useDatasetStore } from '../store/datasetStore'
import { useUploadStore } from '../store/uploadStore'

export default function Recap() {
  const { status, dataset, forget } = useDatasetStore()
  const clearUploads = useUploadStore((s) => s.clear)
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const setYear = (y: number) => setParams({ year: String(y) }, { replace: true })

  const asked = Number(params.get('year'))
  const year = dataset?.years.some((y) => y.year === asked) ? asked : (dataset?.years[0]?.year ?? null)
  const insights = useMemo(() => (dataset && year !== null ? computeInsights(dataset, year) : null), [dataset, year])
  const shareOptions = useMemo(() => (insights ? cardOptions(insights, !!dataset?.demo) : []), [insights, dataset?.demo])
  const [sharing, setSharing] = useState(false)

  if (status === 'loading' || status === 'processing') return null
  if (!dataset || !insights) return <Navigate to="/upload" replace />

  const startOver = async () => {
    if (dataset.demo) {
      navigate('/upload')
      return
    }
    await forget()
    clearUploads()
    navigate('/upload')
  }

  return (
    <div className="mx-auto max-w-6xl px-5 pb-16 pt-8 sm:px-8">
      {dataset.demo && (
        <div className="glass mb-8 flex flex-col gap-3 rounded-2xl px-5 py-4 text-sm sm:flex-row sm:items-center sm:justify-between">
          <p>
            <span className="font-script text-xl text-gradient">Sample data.</span>{' '}
            <span className="text-mute">Every artist, song and channel here is made up.</span>
          </p>
          <Link to="/upload" className="text-paper underline decoration-lilac underline-offset-4">
            Use my own data →
          </Link>
        </div>
      )}

      <Reveal>
        <p className="eyebrow">your year in listening & watching</p>
        <h1 className="mt-3 font-display text-[clamp(2.8rem,8vw,5.5rem)] font-semibold leading-[0.95] tracking-tight">
          Your {insights.year},{' '}
          <span className="inline-block -rotate-2 font-script text-[1.15em] font-normal tracking-normal text-gradient">unwrapped.</span>
        </h1>
        <div className="mt-7 flex flex-wrap items-center gap-3">
          <LinkButton to={`/story?year=${insights.year}`}>
            <svg viewBox="0 0 24 24" className="size-4" aria-hidden>
              <path d="M8 5v14l11-7z" fill="currentColor" />
            </svg>
            Play your story
          </LinkButton>
          <Button variant="ghost" onClick={() => setSharing(true)}>
            <svg viewBox="0 0 24 24" className="size-4" aria-hidden>
              <path d="M12 15V3m0 0L7.5 7.5M12 3l4.5 4.5M5 12v7.5h14V12" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" fill="none" />
            </svg>
            Share
          </Button>
          {!dataset.demo && <InviteButton snapshot={fromInsights(insights)} />}
          {dataset.years.length > 1 && (
            <div className="flex flex-wrap gap-2" role="tablist" aria-label="Year">
              {dataset.years.map((y) => (
                <button
                  key={y.year}
                  role="tab"
                  aria-selected={y.year === insights.year}
                  onClick={() => setYear(y.year)}
                  className={`rounded-full px-4 py-1.5 font-display text-sm font-semibold transition ${
                    y.year === insights.year ? 'bg-signature text-ink' : 'border border-white/15 bg-white/5 text-mute hover:text-paper'
                  }`}
                >
                  {y.year}
                </button>
              ))}
            </div>
          )}
        </div>
      </Reveal>

      {!dataset.demo && <MatchBanner />}
      <RecapGrid i={insights} />
      <ShareSheet open={sharing} options={shareOptions} initial="summary" onClose={() => setSharing(false)} />

      <Reveal className="mt-14">
        <div className="glass gradient-border flex flex-col items-start gap-5 rounded-card p-8 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="font-display text-2xl font-semibold">
              Ready to <span className="font-script font-normal text-gradient">post it?</span>
            </p>
            <p className="mt-1 text-sm text-mute">Straight to your Instagram story, WhatsApp status, X and more. Made on your device.</p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Button onClick={() => setSharing(true)}>Share now</Button>
            <LinkButton variant="ghost" to={`/share?year=${insights.year}`}>
              All cards
            </LinkButton>
            {dataset.demo ? (
              <LinkButton variant="ghost" to="/upload">
                Use my own data
              </LinkButton>
            ) : (
              <Button variant="ghost" onClick={startOver}>
                Delete my data
              </Button>
            )}
          </div>
        </div>
      </Reveal>
    </div>
  )
}

/** Came here from a friend's invite: the match is one tap away. */
function MatchBanner() {
  const invite = pendingInvite()
  if (!invite) return null
  return (
    <Link to="/compare" className="glass gradient-border mt-8 flex items-center justify-between gap-4 rounded-2xl px-5 py-4 transition hover:bg-white/10">
      <span>
        <span className="font-script text-2xl text-gradient">Your match is ready.</span>{' '}
        <span className="text-mute">See how you compare with {invite.name ?? 'your friend'}.</span>
      </span>
      <span className="font-display font-semibold">→</span>
    </Link>
  )
}

function RecapGrid({ i }: { i: Insights }) {
  const { music, video, time, split, personality, has } = i
  const tiles: ReactNode[] = []
  const add = (key: string, span: string, node: ReactNode) =>
    tiles.push(
      <Reveal key={key} delay={(tiles.length % 4) * 0.06} className={span}>
        {node}
      </Reveal>,
    )

  if (personality) {
    add(
      'personality',
      'sm:col-span-2 lg:col-span-4',
      <Tile className="mesh-sunset text-ink">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <TileLabel onColor>You are</TileLabel>
            <p className="mt-2 font-script text-[clamp(2.8rem,7vw,4.5rem)] leading-[1.05]">{personality.name}</p>
            <p className="mt-2 max-w-xl font-display text-lg font-semibold">{personality.tagline}</p>
          </div>
          <p className="max-w-xs rounded-2xl bg-ink/15 p-4 text-sm font-medium backdrop-blur">{personality.reason}</p>
        </div>
        <Sparkle className="absolute right-8 top-6 size-8 animate-twinkle text-paper" />
      </Tile>,
    )
  }

  if (music.ms > 0) {
    add(
      'minutes',
      '',
      <Tile className="mesh-music text-ink">
        <TileLabel onColor>Minutes listened</TileLabel>
        <p className="mt-4 font-display text-5xl font-bold tracking-tight">{minutes(music.ms)}</p>
        <p className="mt-1 font-script text-2xl leading-tight">{compareDuration(music.ms)}</p>
      </Tile>,
    )
  }

  if (has.video) {
    add(
      'watched',
      '',
      <Tile className="mesh-night">
        <TileLabel>Hours watched</TileLabel>
        <p className="mt-4 font-display text-5xl font-bold tracking-tight text-gradient-video">
          {video.estimated ? '~' : ''}
          {hours(video.ms)}
        </p>
        <p className="mt-1 font-script text-2xl leading-tight text-gradient">across {num(video.watches)} videos</p>
        {video.estimated && <p className="mt-2 text-xs text-mute">Estimated: some video lengths are unknown.</p>}
      </Tile>,
    )
  }

  if (music.topArtists.length > 0) {
    add(
      'artists',
      'sm:col-span-2 lg:row-span-2',
      <Tile>
        <TileLabel>Top artists</TileLabel>
        <p className="mt-2 font-display text-2xl font-semibold">
          Your <span className="font-script text-3xl font-normal text-gradient">ranked</span> year
        </p>
        <ol className="mt-5 space-y-2.5">
          {music.topArtists.slice(0, 5).map((a, n) => (
            <li key={a.name} className="flex items-center gap-4 rounded-2xl bg-white/[0.04] p-3 ring-1 ring-white/5">
              <span className={`w-6 font-script text-4xl leading-none ${n === 0 ? 'text-gradient' : 'text-mute'}`}>{n + 1}</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-display font-semibold">{a.name}</span>
                <span className="text-xs text-mute">
                  {num(a.plays)} plays · {hours(a.ms)} hrs
                </span>
              </span>
            </li>
          ))}
        </ol>
      </Tile>,
    )
  }

  if (time.peakHour !== null) {
    add(
      'heatmap',
      'sm:col-span-2',
      <Tile>
        <div className="flex items-baseline justify-between gap-4">
          <TileLabel>When you're on</TileLabel>
          <p className="font-script text-2xl text-gradient">peak: {hourLabel(time.peakHour)}</p>
        </div>
        <div className="mt-4">
          <Heatmap values={time.heatmap} />
        </div>
        {time.peakWeekday !== null && (
          <p className="mt-3 text-sm text-mute">
            Your busiest day of the week: <span className="text-paper">{WEEKDAYS[time.peakWeekday]}s</span>.
          </p>
        )}
      </Tile>,
    )
  }

  if (music.topSongs.length > 0) add('songs', '', <RankTile label="Top songs" items={music.topSongs} tone="music" meta={(s) => `${num(s.plays)}×`} />)
  if (video.topCreators.length > 0)
    add('creators', '', <RankTile label="Top creators" items={video.topCreators} tone="video" meta={(c) => `${num(c.plays)} videos`} />)
  if (music.topPodcasts.length > 0) add('podcasts', '', <RankTile label="Top podcasts" items={music.topPodcasts} tone="music" meta={(p) => `${hours(p.ms)} hrs`} />)

  if (split) {
    const l = Math.round(split.listenShare * 100)
    add(
      'split',
      '',
      <Tile>
        <TileLabel>Listen vs watch</TileLabel>
        <p className="mt-3 font-display text-5xl font-bold tracking-tight">
          <span className="text-gradient-music">{l}</span>
          <span className="text-mute">/</span>
          <span className="text-gradient-video">{100 - l}</span>
        </p>
        <div className="mt-4 flex h-2 overflow-hidden rounded-full">
          <span className="bg-gradient-to-r from-music to-sky" style={{ width: `${l}%` }} />
          <span className="flex-1 bg-gradient-to-r from-peach to-rose" />
        </div>
        <p className="mt-3 text-sm text-mute">
          {hours(split.listenMs)} hrs listening, {hours(split.watchMs)} hrs watching.
        </p>
      </Tile>,
    )
  }

  if (music.streak && music.streak.days > 1) {
    const shown = Math.min(14, music.streak.days)
    add(
      'streak',
      '',
      <Tile>
        <TileLabel>Longest streak</TileLabel>
        <p className="mt-3 font-display text-5xl font-bold tracking-tight">
          {num(music.streak.days)} <span className="font-script text-3xl font-normal text-gradient">days</span>
        </p>
        <div className="mt-4 flex flex-wrap gap-1">
          {Array.from({ length: shown }, (_, n) => (
            <span key={n} className="size-2.5 rounded-full bg-music" />
          ))}
        </div>
        <p className="mt-3 text-sm text-mute">
          Music every day from {dayLabel(music.streak.start)} to {dayLabel(music.streak.end)}.
        </p>
      </Tile>,
    )
  }

  if (music.onRepeat && music.onRepeat.plays > 2) {
    add(
      'repeat',
      '',
      <Tile>
        <TileLabel>On repeat</TileLabel>
        <p className="mt-3 truncate font-display text-xl font-semibold">{music.onRepeat.title}</p>
        <p className="text-xs text-mute">{music.onRepeat.artist}</p>
        <p className="mt-1 font-script text-3xl text-gradient">{music.onRepeat.plays} times in one day</p>
        <p className="mt-2 text-sm text-mute">{dayLabel(music.onRepeat.day)}. We won't ask.</p>
      </Tile>,
    )
  }

  if (video.bingeDay && video.bingeDay.watches > 2) {
    add(
      'binge',
      '',
      <Tile>
        <TileLabel>Biggest binge</TileLabel>
        <p className="mt-3 font-display text-5xl font-bold tracking-tight">
          {num(video.bingeDay.watches)} <span className="font-script text-3xl font-normal text-gradient">videos</span>
        </p>
        <p className="mt-2 text-sm text-mute">All on {dayLabel(video.bingeDay.day)}.</p>
      </Tile>,
    )
  }

  if (music.skipRate !== null && music.streams > 0) {
    add(
      'skips',
      '',
      <Tile>
        <TileLabel>Skip rate</TileLabel>
        <p className="mt-3 font-display text-5xl font-bold tracking-tight text-gradient">{pct(music.skipRate)}</p>
        <p className="mt-2 text-sm text-mute">
          {music.skipRate > 0.3 ? 'Picky. Very picky.' : music.skipRate > 0.15 ? 'You know what you like.' : 'You let songs finish. Respect.'}
        </p>
      </Tile>,
    )
  }

  if (video.shorts !== null && video.watches > 0) {
    add(
      'shorts',
      '',
      <Tile>
        <TileLabel>Shorts</TileLabel>
        <p className="mt-3 font-display text-5xl font-bold tracking-tight text-gradient-video">{num(video.shorts)}</p>
        <p className="mt-2 text-sm text-mute">{pct(video.shorts / video.watches)} of your videos were a minute or less.</p>
      </Tile>,
    )
  }

  if (music.uniqueArtists > 0) {
    add(
      'variety',
      '',
      <Tile>
        <TileLabel>Variety</TileLabel>
        <p className="mt-3 font-display text-5xl font-bold tracking-tight text-gradient-music">{num(music.uniqueArtists)}</p>
        <p className="mt-2 text-sm text-mute">
          artists and {num(music.uniqueTracks)} different songs.
        </p>
      </Tile>,
    )
  }

  if (music.firstSong) {
    add(
      'first',
      '',
      <Tile>
        <TileLabel>First song of the year</TileLabel>
        <p className="mt-3 truncate font-display text-xl font-semibold">{music.firstSong.title}</p>
        <p className="text-xs text-mute">{music.firstSong.artist}</p>
        <p className="mt-2 font-script text-2xl text-gradient">{dayLabel(music.firstSong.ts)}</p>
      </Tile>,
    )
  }

  if (i.crossover.length > 0) {
    add(
      'crossover',
      'sm:col-span-2 lg:col-span-1',
      <Tile>
        <TileLabel>Heard it, then watched it</TileLabel>
        <ul className="mt-4 space-y-2.5">
          {i.crossover.slice(0, 3).map((c) => (
            <li key={c.artist}>
              <span className="block truncate font-display font-semibold">{c.artist}</span>
              <span className="text-xs">
                <span className="text-music">{num(c.streams)} streams</span> <span className="text-mute">·</span>{' '}
                <span className="text-video">{num(c.videos)} videos</span>
              </span>
            </li>
          ))}
        </ul>
      </Tile>,
    )
  }

  if (music.ms > 0) {
    add(
      'months-listen',
      'sm:col-span-2',
      <Tile>
        <TileLabel>Listening by month</TileLabel>
        <div className="mt-5">
          <MonthBars values={music.monthlyMs} gradient="bg-gradient-to-t from-music-deep to-music" label={(v) => `${minutes(v)} minutes`} />
        </div>
      </Tile>,
    )
  }

  if (has.video) {
    add(
      'months-watch',
      'sm:col-span-2',
      <Tile>
        <TileLabel>Videos by month</TileLabel>
        <div className="mt-5">
          <MonthBars values={video.monthlyWatches} gradient="bg-gradient-to-t from-video to-peach" label={(v) => `${num(v)} videos`} />
        </div>
      </Tile>,
    )
  }

  return <div className="mt-10 grid grid-flow-dense grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">{tiles}</div>
}

function RankTile({ label, items, tone, meta }: { label: string; items: RankItem[]; tone: 'music' | 'video'; meta: (r: RankItem) => string }) {
  return (
    <Tile>
      <TileLabel>{label}</TileLabel>
      <ol className="mt-4 space-y-2.5">
        {items.slice(0, 5).map((it, n) => (
          <li key={it.name + n} className="flex items-baseline gap-3">
            <span className={`w-5 shrink-0 font-script text-2xl leading-none ${tone === 'music' ? 'text-gradient-music' : 'text-gradient-video'}`}>
              {n + 1}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate font-display font-semibold">{it.name}</span>
              {it.sub && <span className="block truncate text-xs text-mute">{it.sub}</span>}
            </span>
            <span className="shrink-0 text-xs text-mute">{meta(it)}</span>
          </li>
        ))}
      </ol>
    </Tile>
  )
}
