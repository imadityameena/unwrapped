import { useState } from 'react'
import { Button } from '../components/ui/Button'
import { FEEDBACK_URL, GOOGLE_PRIVACY_URL, YOUTUBE_TERMS_URL } from '../lib/links'
import { useDatasetStore } from '../store/datasetStore'
import { useQuickStore } from '../store/quickStore'
import { useUploadStore } from '../store/uploadStore'

const link = 'text-paper underline decoration-lilac underline-offset-4'

const POINTS = [
  {
    title: 'Your files stay on your device',
    body: 'Your Spotify and YouTube exports are opened and analysed inside this browser tab. They are never uploaded to a server, and we never store or log them.',
  },
  {
    title: 'What leaves your device',
    body: 'To estimate how long you watched, we may look up video lengths with the YouTube Data API. Only the video IDs are sent for this. Nothing else about you is sent, and nothing is linked to your Google account.',
  },
  {
    title: 'Quick Mode screenshots',
    body: 'Screenshots are read on your device with Tesseract, an open-source text reader. The first time, your browser downloads the reader (about 5 MB) from the jsDelivr CDN. Your screenshots are never uploaded or saved, and you can check and edit everything it reads.',
  },
  {
    title: 'Saved only in your browser',
    body: 'Your results can be saved in your browser so you can come back without uploading again. You can delete them at any time.',
  },
  {
    title: 'No accounts, no tracking',
    body: 'There is no sign-in. We use Vercel Web Analytics to count page visits. It uses no cookies and collects no personal data.',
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
          <h2 className="font-display text-xl font-semibold">YouTube API Services</h2>
          <p className="mt-2 text-mute">
            Video lengths come from YouTube API Services. By using Unwrapped with YouTube data you agree to the{' '}
            <a href={YOUTUBE_TERMS_URL} target="_blank" rel="noreferrer" className={link}>
              YouTube Terms of Service
            </a>
            , and Google's handling of those lookups is covered by the{' '}
            <a href={GOOGLE_PRIVACY_URL} target="_blank" rel="noreferrer" className={link}>
              Google Privacy Policy
            </a>
            . Looked-up lengths are cached only in your browser and deleted with the rest of your data.
          </p>
        </section>

        <section className="glass gradient-border rounded-card p-6">
          <h2 className="font-display text-xl font-semibold">Delete everything</h2>
          <p className="mt-2 text-mute">
            Removes your saved results, cached video lengths and any Quick Mode recap from this browser. There is nothing to delete anywhere else, because nothing
            was ever uploaded.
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
