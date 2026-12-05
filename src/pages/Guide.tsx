import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { LinkButton } from '../components/ui/Button'
import { SPOTIFY_PRIVACY_URL, TAKEOUT_URL } from '../lib/links'

const LAST_CHECKED = 'December 2026'

/**
 * Step screenshots: drop images named like spotify-1.png or youtube-3.webp
 * into src/assets/guide/ and they appear under that step automatically.
 */
const SHOTS = import.meta.glob<string>('../assets/guide/*.{png,jpg,jpeg,webp}', { eager: true, import: 'default', query: '?url' })
const shotFor = (platform: string, step: number) => Object.entries(SHOTS).find(([path]) => new RegExp(`/${platform}-${step}\\.\\w+$`).test(path))?.[1]

const ext = 'text-paper underline decoration-lilac underline-offset-4'

function Steps({ platform, items }: { platform: 'spotify' | 'youtube'; items: ReactNode[] }) {
  return (
    <ol className="mt-6 space-y-4">
      {items.map((item, i) => {
        const shot = shotFor(platform, i + 1)
        return (
          <li key={i} className="flex gap-4">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-ink-3 font-display text-sm font-semibold">{i + 1}</span>
            <div className="min-w-0 pt-1">
              <span className="text-paper/90">{item}</span>
              {shot && <img src={shot} alt={`Step ${i + 1}`} loading="lazy" className="mt-3 w-full max-w-md rounded-xl border border-white/10" />}
            </div>
          </li>
        )
      })}
    </ol>
  )
}

export default function Guide() {
  return (
    <div className="mx-auto max-w-3xl px-5 pb-16 pt-6 sm:px-8">
      <h1 className="font-display text-5xl font-semibold tracking-tight sm:text-6xl">Get your <span className="font-script font-normal tracking-normal text-gradient">data</span></h1>
      <p className="mt-3 text-mute">
        Both are official exports of your own data. Last checked: {LAST_CHECKED}.
      </p>

      <section className="mt-12 glass gradient-border rounded-card p-6 sm:p-8">
        <h2 className="font-display text-3xl font-semibold text-gradient-music">Spotify</h2>
        <Steps
          platform="spotify"
          items={[
            <>
              Open{' '}
              <a href={SPOTIFY_PRIVACY_URL} target="_blank" rel="noreferrer" className={ext}>
                spotify.com/account/privacy
              </a>{' '}
              in a browser (not the app) and log in.
            </>,
            <>Scroll to <b>Download your data</b>.</>,
            <>Tick both <b>Account data</b> and <b>Extended streaming history</b>.</>,
            <>Click <b>Request data</b> and confirm through the email Spotify sends you.</>,
            <>Account data usually arrives in about 5 days. Extended history can take up to 30 days.</>,
            <>Download the zip and upload it here as-is.</>,
          ]}
        />
        <p className="mt-6 rounded-2xl border border-sun/40 bg-sun/10 px-4 py-3 text-sm text-sun">
          Tip: request it today. While you wait, try{' '}
          <Link to="/quick" className="underline underline-offset-4">
            Quick Mode
          </Link>{' '}
          with your Wrapped screenshots.
        </p>
      </section>

      <section className="mt-6 glass gradient-border rounded-card p-6 sm:p-8">
        <h2 className="font-display text-3xl font-semibold text-gradient-video">YouTube (Google Takeout)</h2>
        <Steps
          platform="youtube"
          items={[
            <>
              Go to{' '}
              <a href={TAKEOUT_URL} target="_blank" rel="noreferrer" className={ext}>
                takeout.google.com
              </a>
              .
            </>,
            <>Click <b>Deselect all</b>, then tick only <b>YouTube and YouTube Music</b>.</>,
            <>Click <b>Multiple formats</b> and change History from HTML to <b>JSON</b>.</>,
            <>Click <b>All YouTube data included</b>, then Deselect all and tick only <b>history</b>.</>,
            <>Click <b>Next step → Create export</b>.</>,
            <>It's usually ready in under an hour. Download the zip and upload it here as-is.</>,
          ]}
        />
        <p className="mt-6 rounded-2xl border border-video/50 bg-video/10 px-4 py-3 text-sm text-video">
          If your YouTube watch history was turned off, the export will be nearly empty.
        </p>
      </section>

      <div className="mt-10">
        <LinkButton to="/upload">I have my files</LinkButton>
      </div>
    </div>
  )
}
