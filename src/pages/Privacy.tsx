import { useState } from 'react'
import { Button } from '../components/ui/Button'
import { FEEDBACK_URL, GOOGLE_PRIVACY_URL, YOUTUBE_TERMS_URL } from '../lib/links'
import { useDatasetStore } from '../store/datasetStore'
import { useQuickStore } from '../store/quickStore'
import { useUploadStore } from '../store/uploadStore'

const link = 'text-paper underline decoration-lilac underline-offset-4'

const POINTS = [
  {
    title: 'Your files stay with you',
    body: 'Your Spotify and YouTube files are opened right on your phone or computer. They are never sent to us, and we never keep or look at them.',
  },
  {
    title: 'The one thing we look up',
    body: 'To work out how long you watched, we may ask YouTube how long each video is. Only the videos’ codes are sent for this. Nothing about you is sent, and nothing is linked to your Google account.',
  },
  {
    title: 'Quick Mode screenshots',
    body: 'Screenshots are read right on your phone or computer by a free, open-source text reader. The first time, the reader itself is downloaded (it’s a few megabytes). Your screenshots are never sent anywhere or saved, and you can check and fix everything it reads.',
  },
  {
    title: 'Saved only on your phone or computer',
    body: 'Your results can be kept on your phone or computer so you can come back to them later. You can delete them at any time.',
  },
  {
    title: 'No accounts, no tracking',
    body: 'There is no sign-up. We only count how many people visit, with no cookies and nothing personal.',
  },
  {
    title: 'Not affiliated',
    body: 'Unwrapped works with your Spotify and YouTube data but is not affiliated with, endorsed by, or connected to Spotify or Google.',
  },
]

const LAST_UPDATED = 'December 2026'

export default function Privacy() {
  const forget = useDatasetStore((st) => st.forget)
  const clearUploads = useUploadStore((st) => st.clear)
  const clearQuick = useQuickStore((st) => st.clear)
  const [deleted, setDeleted] = useState(false)

  const deleteAll = async () => {
    await forget()
    clearUploads()
    clearQuick()
    setDeleted(true)
  }

  return (
    <div className="mx-auto max-w-3xl px-5 pb-16 pt-6 sm:px-8">
      <h1 className="font-display text-5xl font-semibold tracking-tight sm:text-6xl">Privacy, <span className="font-script font-normal tracking-normal text-gradient">plainly</span></h1>
      <p className="mt-3 text-mute">Last updated: {LAST_UPDATED}.</p>
      <div className="mt-10 space-y-4">
        {POINTS.map((p) => (
          <section key={p.title} className="glass rounded-card p-6">
            <h2 className="font-display text-xl font-semibold">{p.title}</h2>
            <p className="mt-2 text-mute">{p.body}</p>
          </section>
        ))}

        <section className="glass rounded-card p-6">
          <h2 className="font-display text-xl font-semibold">About YouTube video lengths</h2>
          <p className="mt-2 text-mute">
            Video lengths come from YouTube (YouTube API Services). By using Unwrapped with your YouTube history you agree to the{' '}
            <a href={YOUTUBE_TERMS_URL} target="_blank" rel="noreferrer" className={link}>
              YouTube Terms of Service
            </a>
            , and those look-ups are covered by the{' '}
            <a href={GOOGLE_PRIVACY_URL} target="_blank" rel="noreferrer" className={link}>
              Google Privacy Policy
            </a>
            . The lengths are kept only on your phone or computer and deleted with the rest of your data.
          </p>
        </section>

        <section className="glass gradient-border rounded-card p-6">
          <h2 className="font-display text-xl font-semibold">Delete everything</h2>
          <p className="mt-2 text-mute">
            Removes your saved results, video lengths and any Quick Mode recap from this phone or computer. There's nothing to delete anywhere else, because
            nothing was ever sent to us.
          </p>
          <div className="mt-5 flex flex-wrap items-center gap-4">
            <Button variant="ghost" onClick={deleteAll} disabled={deleted}>
              {deleted ? 'Deleted' : 'Delete my data'}
            </Button>
            {deleted && <span className="font-script text-xl text-gradient">All gone.</span>}
          </div>
        </section>

        <p className="pt-2 text-sm text-mute">
          Questions about privacy?{' '}
          <a href={FEEDBACK_URL} target="_blank" rel="noreferrer" className={link}>
            Ask on GitHub ↗
          </a>
        </p>
      </div>
    </div>
  )
}
