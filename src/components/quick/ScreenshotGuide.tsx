import { useState, type ReactNode } from 'react'

/**
 * "Which screenshots?": small sketches of the screens Quick Mode reads, per app, so people
 * know what to capture before they upload. Sketches only, with made-up names.
 */

type App = 'spotify' | 'ytmusic'

const ACCENT: Record<App, { main: string; soft: string; name: string; how: string }> = {
  spotify: {
    main: '#1ed760',
    soft: 'rgba(30,215,96,0.18)',
    name: 'Spotify Wrapped',
    how: 'Open Wrapped in the Spotify app and pause on each of these slides before you screenshot.',
  },
  ytmusic: {
    main: '#ff0033',
    soft: 'rgba(255,0,51,0.18)',
    name: 'YouTube Music Recap',
    how: 'Open your Recap in the YouTube Music app and screenshot the card with your top songs, top artists and minutes.',
  },
}

const ARTISTS = ['Nova Lane', 'The Driftwoods', 'Kiri Sol', 'Avi Rao', 'Moonbeam']
const SONGS: [string, string][] = [
  ['Midnight Drive', 'Nova Lane'],
  ['Paper Sun', 'Kiri Sol'],
  ['Satellite', 'Avi Rao'],
  ['Golden Hour', 'Moonbeam'],
  ['Slow Tide', 'The Driftwoods'],
]

function Phone({ app, children, bad }: { app: App; children: ReactNode; bad?: boolean }) {
  const a = ACCENT[app]
  return (
    <div
      className={`relative aspect-[9/16] w-full overflow-hidden rounded-[1.1rem] border p-2.5 text-[7.5px] leading-tight text-paper shadow-lg ${bad ? 'border-white/10 opacity-60 grayscale-[40%]' : 'border-white/15'}`}
      style={{ background: `radial-gradient(120% 70% at 0% 0%, ${a.soft}, transparent 60%), linear-gradient(160deg, #1a1622, #0d0b12)` }}
      aria-hidden
    >
      <div className="mx-auto mb-2 h-1 w-8 rounded-full bg-white/25" />
      {children}
    </div>
  )
}

const Title = ({ children, color }: { children: ReactNode; color: string }) => (
  <p className="mb-1.5 font-display text-[10px] font-bold uppercase tracking-wide" style={{ color }}>
    {children}
  </p>
)

function TopArtists({ app }: { app: App }) {
  const c = ACCENT[app].main
  return (
    <Phone app={app}>
      <Title color={c}>Your top artists</Title>
      <ol className="space-y-1.5">
        {ARTISTS.map((name, n) => (
          <li key={name} className="flex items-center gap-1.5">
            <span className="w-2 font-semibold text-white/60">{n + 1}</span>
            <span className="size-3.5 shrink-0 rounded-full" style={{ background: `linear-gradient(135deg, ${c}, #b9a7ff)` }} />
            <span className="truncate font-semibold">{name}</span>
          </li>
        ))}
      </ol>
    </Phone>
  )
}

function TopSongs({ app }: { app: App }) {
  const c = ACCENT[app].main
  return (
    <Phone app={app}>
      <Title color={c}>Your top songs</Title>
      <ol className="space-y-1.5">
        {SONGS.map(([title, by], n) => (
          <li key={title} className="flex items-center gap-1.5">
            <span className="w-2 font-semibold text-white/60">{n + 1}</span>
            <span className="size-3.5 shrink-0 rounded-[3px]" style={{ background: `linear-gradient(135deg, #ffb38a, ${c})` }} />
            <span className="min-w-0">
              <span className="block truncate font-semibold">{title}</span>
              <span className="block truncate text-[6.5px] text-white/55">{by}</span>
            </span>
          </li>
        ))}
      </ol>
    </Phone>
  )
}

function Minutes({ app }: { app: App }) {
  const c = ACCENT[app].main
  const value = app === 'spotify' ? '48,213' : '2,640'
  return (
    <Phone app={app}>
      <div className="grid h-[85%] place-items-center text-center">
        <div>
          <p className="text-[7px] text-white/60">You listened for</p>
          <p className="font-display text-[19px] font-bold" style={{ color: c }}>
            {value}
          </p>
          <p className="font-semibold">minutes</p>
        </div>
      </div>
    </Phone>
  )
}

function Summary({ app }: { app: App }) {
  const c = ACCENT[app].main
  return (
    <Phone app={app}>
      <div className="mb-2 h-9 rounded-md" style={{ background: `linear-gradient(135deg, ${c}, #b9a7ff 70%, #ff7ac6)` }} />
      <div className="grid grid-cols-2 gap-1.5">
        {[
          ['Top artists', ARTISTS],
          ['Top songs', SONGS.map(([t]) => t)],
        ].map(([label, items]) => (
          <div key={label as string}>
            <p className="mb-0.5 text-[6px] font-semibold uppercase text-white/55">{label}</p>
            {(items as string[]).slice(0, 5).map((x, n) => (
              <p key={x} className="truncate text-[6.5px] font-semibold">
                {n + 1} {x}
              </p>
            ))}
          </div>
        ))}
      </div>
      <div className="mt-2 grid grid-cols-2 gap-1.5">
        <div>
          <p className="text-[6px] uppercase text-white/55">Minutes</p>
          <p className="font-display text-[11px] font-bold">48,213</p>
        </div>
        <div>
          <p className="text-[6px] uppercase text-white/55">Top genre</p>
          <p className="font-display text-[11px] font-bold">Indie Pop</p>
        </div>
      </div>
    </Phone>
  )
}

function Recap() {
  const c = ACCENT.ytmusic.main
  const bullet = (n: number) => (
    <span className="grid size-2.5 shrink-0 place-items-center rounded-full bg-white text-[5.5px] font-bold text-ink">{n + 1}</span>
  )
  return (
    <Phone app="ytmusic">
      <p className="mb-1.5 text-center font-display text-[12px] font-bold" style={{ color: c }}>
        2026 Recap
      </p>
      <div className="grid grid-cols-2 gap-1.5">
        {[
          ['Top songs', SONGS.map(([t]) => t)],
          ['Top artists', ARTISTS],
        ].map(([label, items]) => (
          <div key={label as string}>
            <p className="mb-1 rounded-full bg-white px-1 py-0.5 text-center text-[6px] font-bold uppercase text-ink">{label}</p>
            {(items as string[]).map((x, n) => (
              <p key={x} className="mb-0.5 flex items-center gap-0.5 truncate text-[6.5px]">
                {bullet(n)}
                <span className="truncate">{x}</span>
              </p>
            ))}
          </div>
        ))}
      </div>
      <div className="mt-3 text-center">
        <p className="font-display text-[15px] font-bold">2,640</p>
        <p className="text-[7px]">minutes</p>
      </div>
    </Phone>
  )
}

function Intro({ app }: { app: App }) {
  const c = ACCENT[app].main
  return (
    <Phone app={app} bad>
      <div className="grid h-[85%] place-items-center text-center">
        <div>
          <div className="mx-auto mb-2 size-8 rounded-full" style={{ background: `conic-gradient(${c}, #b9a7ff, #ff7ac6, ${c})` }} />
          <p className="font-display text-[11px] font-bold">Your 2026</p>
          <p className="text-white/60">is here…</p>
        </div>
      </div>
    </Phone>
  )
}

const SHOTS: Record<App, { label: string; note: string; view: ReactNode }[]> = {
  spotify: [
    { label: 'Summary card', note: 'Best: everything on one screen', view: <Summary app="spotify" /> },
    { label: 'Top artists', note: 'The numbered list', view: <TopArtists app="spotify" /> },
    { label: 'Top songs', note: 'With the artist under each', view: <TopSongs app="spotify" /> },
    { label: 'Minutes', note: 'The big number', view: <Minutes app="spotify" /> },
  ],
  ytmusic: [
    { label: 'Recap card', note: 'Best: songs, artists and minutes', view: <Recap /> },
    { label: 'Top artists', note: 'If shown on its own', view: <TopArtists app="ytmusic" /> },
    { label: 'Top songs', note: 'If shown on its own', view: <TopSongs app="ytmusic" /> },
    { label: 'Minutes', note: 'The big number', view: <Minutes app="ytmusic" /> },
  ],
}

export function ScreenshotGuide() {
  const [app, setApp] = useState<App>('spotify')
  const a = ACCENT[app]
  return (
    <section className="glass mt-10 rounded-card p-6 sm:p-8" aria-labelledby="shot-guide">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow">which screenshots?</p>
          <h2 id="shot-guide" className="mt-2 font-display text-2xl font-semibold">
            Upload screens like these
          </h2>
        </div>
        <div role="tablist" aria-label="App" className="flex rounded-full border border-white/15 p-1 text-sm">
          {(['spotify', 'ytmusic'] as App[]).map((x) => (
            <button
              key={x}
              type="button"
              role="tab"
              aria-selected={app === x}
              onClick={() => setApp(x)}
              className={`rounded-full px-4 py-1.5 font-semibold transition ${app === x ? 'text-ink' : 'text-mute hover:text-paper'}`}
              style={app === x ? { background: ACCENT[x].main } : undefined}
            >
              {x === 'spotify' ? 'Spotify' : 'YouTube Music'}
            </button>
          ))}
        </div>
      </div>
      <p className="mt-3 max-w-2xl text-sm text-mute">{a.how}</p>

      {/* A swipeable row on phones, a grid on wider screens. */}
      <ul className="-mx-6 mt-6 flex snap-x gap-4 overflow-x-auto px-6 pb-2 sm:mx-0 sm:grid sm:grid-cols-5 sm:overflow-visible sm:px-0 sm:pb-0">
        {SHOTS[app].map((s) => (
          <li key={s.label} className="w-36 shrink-0 snap-start sm:w-auto">
            {s.view}
            <p className="mt-2 flex items-center gap-1.5 text-sm font-semibold">
              <span className="grid size-4 place-items-center rounded-full text-[10px] text-ink" style={{ background: a.main }}>
                ✓
              </span>
              {s.label}
            </p>
            <p className="text-xs text-mute">{s.note}</p>
          </li>
        ))}
        <li className="w-36 shrink-0 snap-start sm:w-auto">
          <Intro app={app} />
          <p className="mt-2 flex items-center gap-1.5 text-sm font-semibold text-mute">
            <span className="grid size-4 place-items-center rounded-full bg-white/15 text-[10px]">✕</span>
            Skip intro slides
          </p>
          <p className="text-xs text-mute">No names or numbers on them</p>
        </li>
      </ul>
      <p className="mt-5 text-xs text-mute">Tip: full-screen, uncropped screenshots read best. Add up to a few per app; we combine them.</p>
    </section>
  )
}
