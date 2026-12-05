import { useEffect, useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { Button, LinkButton } from '../components/ui/Button'
import type { Dataset } from '../lib/data/types'
import type { PipelineStep } from '../lib/pipeline/messages'
import { useDatasetStore, type Progress } from '../store/datasetStore'
import { useUploadStore } from '../store/uploadStore'

const STEPS: { step: PipelineStep; label: string }[] = [
  { step: 'read', label: 'Reading your files' },
  { step: 'clean', label: 'Cleaning up your history' },
  { step: 'enrich', label: 'Looking up video lengths' },
  { step: 'save', label: 'Saving in your browser' },
]

const fmt = new Intl.NumberFormat()
const hours = (ms: number) => fmt.format(Math.round(ms / 3_600_000))

export default function Processing() {
  const files = useUploadStore((s) => s.files)
  const clearUploads = useUploadStore((s) => s.clear)
  const { status, dataset, progress, error, processedFrom, process, forget } = useDatasetStore()
  const navigate = useNavigate()

  const hasNewUpload = files.length > 0 && files !== processedFrom
  useEffect(() => {
    if (hasNewUpload) process(files)
  }, [hasNewUpload, files, process])

  if (status === 'loading' || hasNewUpload) return null
  if (status === 'idle') return <Navigate to="/upload" replace />

  return (
    <div className="mx-auto max-w-2xl px-5 pb-16 pt-10 sm:px-8">
      {status === 'processing' && <Working progress={progress} />}

      {status === 'error' && (
        <>
          <h1 className="font-display text-5xl font-semibold tracking-tight">That didn't <span className="font-script font-normal tracking-normal text-gradient">work.</span></h1>
          <p className="mt-4 text-mute">{error}</p>
          <Button className="mt-8" onClick={() => navigate('/upload')}>
            Back to upload
          </Button>
        </>
      )}

      {status === 'done' && dataset && (
        <Summary
          dataset={dataset}
          onStartOver={async () => {
            await forget()
            clearUploads()
            navigate('/upload')
          }}
        />
      )}
    </div>
  )
}

function Working({ progress }: { progress: Progress | null }) {
  const current = STEPS.findIndex((s) => s.step === progress?.step)
  return (
    <>
      <h1 className="font-display text-5xl font-semibold tracking-tight">Getting <span className="font-script font-normal tracking-normal text-gradient">ready…</span></h1>
      <ol className="mt-8 space-y-3 text-lg">
        {STEPS.map((s, i) => {
          const state = i < current ? 'done' : i === current ? 'active' : 'todo'
          const pct =
            state === 'active' && progress?.total ? Math.min(100, Math.round(((progress.done ?? 0) / progress.total) * 100)) : null
          return (
            <li key={s.step} className={`flex items-baseline gap-3 ${state === 'todo' ? 'text-mute/50' : ''}`}>
              <span className={`w-4 ${state === 'done' ? 'text-music' : ''}`}>
                {state === 'done' ? '✓' : state === 'active' ? <Dot /> : '·'}
              </span>
              <span>{s.label}</span>
              {pct !== null && <span className="text-sm tabular-nums text-mute">{pct}%</span>}
            </li>
          )
        })}
      </ol>
      {progress && <p className="mt-6 text-sm text-mute">{progress.detail}</p>}
    </>
  )
}

function Dot() {
  return <span className="inline-block size-2 animate-pulse rounded-full bg-paper align-middle" />
}

function Summary({ dataset, onStartOver }: { dataset: Dataset; onStartOver: () => void }) {
  const [showDetails, setShowDetails] = useState(false)
  const { report, years, enrichment } = dataset
  const latest = years[0]

  if (!latest) {
    // Files were valid exports but held no plays or videos (e.g. watch history was paused).
    return (
      <>
        <h1 className="font-display text-5xl font-semibold tracking-tight">
          Nothing to <span className="font-script font-normal tracking-normal text-gradient">unwrap</span> yet.
        </h1>
        <p className="mt-4 max-w-xl text-mute">
          These files are the right kind of export, but they don't contain any plays or videos. If your YouTube watch history was turned off, Takeout has nothing to
          export. For Spotify, check that you uploaded the streaming history zip, not just your account details.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Button onClick={onStartOver}>Try other files</Button>
          <LinkButton variant="ghost" to="/quick">
            Use Quick Mode instead
          </LinkButton>
          <LinkButton variant="ghost" to="/faq">
            FAQ
          </LinkButton>
        </div>
      </>
    )
  }

  return (
    <>
      <h1 className="font-display text-5xl font-semibold tracking-tight">Your history is <span className="font-script font-normal tracking-normal text-gradient">ready.</span></h1>
      {latest && (
        <p className="mt-3 text-mute">
          {years.length > 1 ? `${years.length} years of history, from ${years.at(-1)!.year} to ${latest.year}.` : `History from ${latest.year}.`}
        </p>
      )}

      <div className="mt-8 grid gap-4 sm:grid-cols-2">
        {report.spotify.kept > 0 && latest && (
          <Stat tone="music" label={`Spotify streams in ${latest.year}`} value={fmt.format(latest.streams)} sub={`${hours(latest.listenMs)} hours listened`} />
        )}
        {report.youtube.kept > 0 && latest && (
          <Stat tone="video" label={`YouTube videos in ${latest.year}`} value={fmt.format(latest.watches)} />
        )}
      </div>

      {years.length > 1 && (
        <table className="mt-8 w-full text-sm">
          <thead className="text-left text-mute">
            <tr>
              <th className="py-1 font-normal">Year</th>
              {report.spotify.kept > 0 && <th className="py-1 text-right font-normal">Streams</th>}
              {report.spotify.kept > 0 && <th className="py-1 text-right font-normal">Hours</th>}
              {report.youtube.kept > 0 && <th className="py-1 text-right font-normal">Videos</th>}
            </tr>
          </thead>
          <tbody className="tabular-nums">
            {years.map((y) => (
              <tr key={y.year} className="border-t border-white/10">
                <td className="py-1.5">{y.year}</td>
                {report.spotify.kept > 0 && <td className="py-1.5 text-right">{fmt.format(y.streams)}</td>}
                {report.spotify.kept > 0 && <td className="py-1.5 text-right">{hours(y.listenMs)}</td>}
                {report.youtube.kept > 0 && <td className="py-1.5 text-right">{fmt.format(y.watches)}</td>}
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {enrichment.state !== 'done' && (
        <p className="mt-6 glass rounded-2xl p-4 text-sm text-mute">{enrichment.reason}</p>
      )}

      <button className="mt-6 text-sm text-mute underline underline-offset-4" onClick={() => setShowDetails((v) => !v)}>
        {showDetails ? 'Hide' : 'Show'} what we cleaned up
      </button>
      {showDetails && <CleaningDetails dataset={dataset} />}

      <div className="mt-10 flex flex-wrap gap-3">
        <LinkButton to="/recap">
          See your recap <span className="transition-transform duration-300 group-hover:translate-x-1">→</span>
        </LinkButton>
        <Button variant="ghost" onClick={onStartOver}>
          Delete my data and start over
        </Button>
      </div>
    </>
  )
}

function Stat({ tone, label, value, sub }: { tone: 'music' | 'video'; label: string; value: string; sub?: string }) {
  return (
    <div className="glass gradient-border rounded-card p-6">
      <p className="text-sm text-mute">{label}</p>
      <p className={`mt-1 font-display text-4xl font-semibold tabular-nums ${tone === 'music' ? 'text-gradient-music' : 'text-gradient-video'}`}>{value}</p>
      {sub && <p className="mt-1 text-sm text-mute">{sub}</p>}
    </div>
  )
}

function CleaningDetails({ dataset }: { dataset: Dataset }) {
  const { spotify: s, youtube: y } = dataset.report
  const rows: [string, number][] = [
    ...(s.raw > 0
      ? ([
          ['Spotify records read', s.raw],
          ['Plays kept', s.kept],
          ['Without track info (local files, removed tracks)', s.noMetadata],
          ['Zero-second plays', s.zeroPlay],
          ['Already covered by extended history', s.overlap],
          ['Duplicates', s.duplicates],
        ] as [string, number][])
      : []),
    ...(y.raw > 0
      ? ([
          ['YouTube records read', y.raw],
          ['Videos kept', y.kept],
          ['Ads', y.ads],
          ['Removed or private videos', y.removed],
          ['Not videos (posts, stories, …)', y.other],
          ['Duplicates', y.duplicates],
        ] as [string, number][])
      : []),
  ]
  return (
    <dl className="mt-3 space-y-1 text-sm">
      {rows
        .filter(([, n], i) => n > 0 || i === 0)
        .map(([label, n]) => (
          <div key={label} className="flex justify-between gap-4 text-mute">
            <dt>{label}</dt>
            <dd className="tabular-nums text-paper">{fmt.format(n)}</dd>
          </div>
        ))}
    </dl>
  )
}
