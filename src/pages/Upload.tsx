import { Link, useNavigate } from 'react-router-dom'
import { Dropzone } from '../components/ui/Dropzone'
import { Button } from '../components/ui/Button'
import { statusOf, useUploadStore } from '../store/uploadStore'

export default function Upload() {
  const { files, scanning, notices, addUploads, removeContainer } = useUploadStore()
  const navigate = useNavigate()

  const spotify = statusOf(files, 'spotify', scanning.spotify)
  const youtube = statusOf(files, 'youtube', scanning.youtube)
  const readyCount = [spotify, youtube].filter((s) => s === 'ready').length
  const busy = scanning.spotify || scanning.youtube

  return (
    <div className="mx-auto max-w-5xl px-5 pb-16 pt-6 sm:px-8">
      <h1 className="font-display text-5xl font-semibold tracking-tight sm:text-6xl">Drop your <span className="font-script font-normal tracking-normal text-gradient">exports</span></h1>
      <p className="mt-3 max-w-xl text-mute">
        Add one or both. Your files stay private and never leave your phone or computer.{' '}
        <Link to="/guide" className="text-paper underline decoration-lilac underline-offset-4">
          Don't have them yet?
        </Link>
      </p>

      <Link
        to="/quick"
        className="glass gradient-border mt-6 flex flex-col gap-1 rounded-2xl px-5 py-4 transition hover:bg-white/5 sm:flex-row sm:items-center sm:justify-between"
      >
        <span>
          <span className="font-script text-xl text-gradient">Still waiting on your export?</span>{' '}
          <span className="text-sm text-mute">Get a quick recap from your Wrapped or Recap screenshots.</span>
        </span>
        <span className="font-display text-sm font-semibold">Quick Mode →</span>
      </Link>

      <div className="mt-10 grid gap-6 md:grid-cols-2">
        <Dropzone
          platform="spotify"
          title="Spotify"
          hint="The file Spotify emails you (my_spotify_data). Extended streaming history gives the best results."
          status={spotify}
          files={files.filter((f) => f.platform === 'spotify')}
          notices={notices.spotify}
          onFiles={(f) => addUploads('spotify', f)}
          onRemove={removeContainer}
        />
        <Dropzone
          platform="youtube"
          title="YouTube"
          hint="Your Google Takeout download with YouTube history (pick JSON when you export)."
          status={youtube}
          files={files.filter((f) => f.platform === 'youtube')}
          notices={notices.youtube}
          onFiles={(f) => addUploads('youtube', f)}
          onRemove={removeContainer}
        />
      </div>

      <div className="mt-10 flex flex-col items-start gap-3 sm:flex-row sm:items-center">
        <Button disabled={readyCount === 0 || busy} onClick={() => navigate('/processing')}>
          {readyCount === 2 ? 'Unwrap my year' : readyCount === 1 ? 'Continue with one platform' : 'Unwrap my year'}
        </Button>
        {readyCount === 1 && (
          <p className="text-sm text-mute">Add the other one to see how your listening and watching connect.</p>
        )}
      </div>
    </div>
  )
}
