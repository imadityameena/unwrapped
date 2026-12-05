import type { ReactNode } from 'react'
import { LinkButton } from '../components/ui/Button'

const LAST_CHECKED = 'December 2026'

function Steps({ items }: { items: ReactNode[] }) {
  return (
    <ol className="mt-6 space-y-4">
      {items.map((item, i) => (
        <li key={i} className="flex gap-4">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-ink-3 font-display text-sm font-semibold">
            {i + 1}
          </span>
          <span className="pt-1 text-paper/90">{item}</span>
        </li>
      ))}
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
          items={[
            <>Open <b>spotify.com</b> in a browser (not the app) and log in.</>,
            <>Go to <b>Account → Account privacy → Download your data</b>.</>,
            <>Tick both <b>Account data</b> and <b>Extended streaming history</b>.</>,
            <>Click <b>Request data</b> and confirm through the email Spotify sends you.</>,
            <>Account data usually arrives in about 5 days. Extended history can take up to 30 days.</>,
            <>Download the zip and upload it here as-is.</>,
          ]}
        />
        <p className="mt-6 rounded-2xl border border-sun/40 bg-sun/10 px-4 py-3 text-sm text-sun">
          Tip: request it today. You can come back as soon as the first email arrives.
        </p>
      </section>

      <section className="mt-6 glass gradient-border rounded-card p-6 sm:p-8">
        <h2 className="font-display text-3xl font-semibold text-gradient-video">YouTube (Google Takeout)</h2>
        <Steps
          items={[
            <>Go to <b>takeout.google.com</b>.</>,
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
