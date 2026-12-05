import { useEffect, useRef, useState, type DragEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { InviteButton } from '../components/compare/InviteButton'
import { ScreenshotGuide } from '../components/quick/ScreenshotGuide'
import { ShareSheet } from '../components/share/ShareSheet'
import { Button } from '../components/ui/Button'
import { Reveal } from '../components/ui/Reveal'
import { createReader, UnreadableImageError, type Reader } from '../lib/quick/ocr'
import { buildRecap, platformsOf } from '../lib/quick/recap'
import { SOURCE_NAMES, emptyPlatform, hasContent, type QuickPlatform, type QuickRecap, type QuickSong, type QuickSource, type ScreenshotReading } from '../lib/quick/types'
import { fromQuick, pendingInvite } from '../lib/compare/snapshot'
import { quickOptions } from '../lib/share/options'
import { useQuickStore } from '../store/quickStore'

const MAX_SHOTS = 10
const SOURCES: QuickSource[] = ['spotify', 'ytmusic']

interface Shot {
  file: File
  url: string
  reading?: ScreenshotReading
  source: QuickSource
  failed?: boolean
}

type Step = { name: 'pick' } | { name: 'reading'; index: number; progress: number; preparing: boolean } | { name: 'review' }

/** Wrapped season runs December into January, so early in the year it's still last year's recap. */
const defaultYear = () => {
  const now = new Date()
  return now.getMonth() < 6 ? now.getFullYear() - 1 : now.getFullYear()
}

/** Drops blank rows and platforms with nothing in them. */
function tidy(r: QuickRecap): QuickRecap {
  const platforms: QuickRecap['platforms'] = {}
  for (const src of SOURCES) {
    const p = r.platforms[src]
    if (!p) continue
    const t: QuickPlatform = {
      artists: p.artists.map((a) => a.trim()).filter(Boolean),
      songs: p.songs.map((s) => ({ title: s.title.trim(), artist: s.artist?.trim() || undefined })).filter((s) => s.title),
      minutes: p.minutes && p.minutes > 0 ? Math.round(p.minutes) : null,
      genre: p.genre?.trim() || null,
    }
    if (hasContent(t)) platforms[src] = t
  }
  return { year: r.year, platforms }
}

export default function Quick() {
  const navigate = useNavigate()
  const { recap: saved, setRecap } = useQuickStore()
  const [shots, setShots] = useState<Shot[]>([])
  // Coming back from the story ("Edit details") opens the saved recap for editing.
  const [step, setStep] = useState<Step>(saved ? { name: 'review' } : { name: 'pick' })
  const [draft, setDraft] = useState<QuickRecap>(saved ?? { year: defaultYear(), platforms: { spotify: emptyPlatform() } })
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [sharing, setSharing] = useState(false)
  const [invite] = useState(pendingInvite)
  /** The OCR engine. Starts loading as soon as a screenshot is added, so reading can begin at once. */
  const loading = useRef<Promise<Reader> | null>(null)
  const reader = useRef<Reader | null>(null)
  const cancelled = useRef(false)

  const warmUp = () => {
    if (!loading.current) {
      const p = createReader()
      loading.current = p
      p.then(
        (r) => (reader.current = r),
        () => (loading.current = null), // retried on "Read my screenshots"
      )
    }
    return loading.current
  }

  // Free the thumbnails and the OCR worker when leaving the page.
  const urls = useRef<string[]>([])
  useEffect(() => {
    cancelled.current = false
    const list = urls.current
    return () => {
      cancelled.current = true
      list.forEach((u) => URL.revokeObjectURL(u))
      loading.current?.then((r) => r.close()).catch(() => {})
      loading.current = null
      reader.current = null
    }
  }, [])

  const addFiles = (files: File[]) => {
    setError(null)
    const images = files.filter((f) => f.type.startsWith('image/') || /\.(png|jpe?g|webp|heic)$/i.test(f.name))
    if (images.length < files.length) setError('Only images work here. For export zips, use the main upload page.')
    const room = MAX_SHOTS - shots.length
    const added = images.slice(0, room).map((file) => {
      const url = URL.createObjectURL(file)
      urls.current.push(url)
      return { file, url, source: 'spotify' as QuickSource }
    })
    if (images.length > room) setError(`Up to ${MAX_SHOTS} screenshots at a time.`)
    setShots((s) => [...s, ...added])
    if (added.length) warmUp().catch(() => {})
  }

  const read = async () => {
    setError(null)
    setNotice(null)
    setStep({ name: 'reading', index: 0, progress: 0, preparing: !reader.current })
    let engine: Reader
    try {
      engine = await warmUp()
    } catch {
      setStep({ name: 'pick' })
      setError("Couldn't load the text reader. Check your connection and try again, or fill it in yourself.")
      return
    }

    const done: Shot[] = []
    for (const [index, shot] of shots.entries()) {
      if (cancelled.current) return
      setStep({ name: 'reading', index, progress: 0, preparing: false })
      try {
        const reading = await engine.read(shot.file, (progress) => setStep({ name: 'reading', index, progress, preparing: false }))
        done.push({ ...shot, reading, failed: false })
      } catch (e) {
        if (!(e instanceof UnreadableImageError)) console.error(e)
        done.push({ ...shot, reading: undefined, failed: true })
      }
    }
    if (cancelled.current) return

    // Unknown platform: follow the other screenshots, else assume Spotify.
    const known = done.map((s) => s.reading?.source).find(Boolean) ?? 'spotify'
    const final = done.map((s) => ({ ...s, source: s.reading?.source ?? known }))
    setShots(final)
    const recap = recapFrom(final)
    setDraft(recap)
    const failed = final.filter((s) => s.failed).length
    if (platformsOf(tidy(recap)).length === 0) setNotice("We couldn't read much from those. Fill in what's missing below.")
    else if (failed) setNotice(`${failed} screenshot${failed > 1 ? 's' : ''} couldn't be opened. Check the details below.`)
    else setNotice('Here’s what we read. Fix anything that looks off.')
    setStep({ name: 'review' })
  }

  const recapFrom = (list: Shot[]) => {
    const ok = list.filter((s) => s.reading)
    return buildRecap(
      ok.map((s) => s.reading!),
      ok.map((s) => s.source),
      defaultYear(),
    )
  }

  const changeSource = (n: number, source: QuickSource) => {
    const next = shots.map((s, i) => (i === n ? { ...s, source } : s))
    setShots(next)
    setDraft({ ...recapFrom(next), year: draft.year })
  }

  const clean = tidy(draft)
  const ready = platformsOf(clean).length > 0

  const play = () => {
    setRecap(clean)
    navigate('/quick/story')
  }


  const startOver = () => {
    setShots([])
    setNotice(null)
    setError(null)
    setDraft({ year: defaultYear(), platforms: { spotify: emptyPlatform() } })
    setStep({ name: 'pick' })
  }

  return (
    <div className="mx-auto max-w-5xl px-5 pb-16 pt-6 sm:px-8">
      <Reveal>
        <p className="eyebrow">quick mode · about a minute</p>
        <h1 className="mt-3 font-display text-[clamp(2.6rem,7vw,4.5rem)] font-semibold leading-[0.98] tracking-tight">
          No export yet? <span className="inline-block -rotate-2 font-script text-[1.1em] font-normal tracking-normal text-gradient">Use screenshots.</span>
        </h1>
        <p className="mt-5 max-w-2xl text-lg text-mute">
          Spotify's data export can take up to 30 days. Until then, add screenshots of your <span className="text-paper">Spotify Wrapped</span> or{' '}
          <span className="text-paper">YouTube Music Recap</span> and get a lighter recap now.
        </p>
      </Reveal>

      {error && <p className="mt-6 rounded-2xl border border-video/40 bg-video/10 px-5 py-4 text-sm">{error}</p>}

      {step.name === 'pick' && (
        <>
          <PickStep shots={shots} onFiles={addFiles} onRemove={(n) => setShots((s) => s.filter((_, i) => i !== n))} onRead={read} onManual={() => setStep({ name: 'review' })} />
          <ScreenshotGuide />
        </>
      )}

      {step.name === 'reading' && <ReadingStep step={step} total={shots.length} />}

      {step.name === 'review' && (
        <div className="mt-10">
          {notice && <p className="mb-6 font-script text-2xl text-gradient">{notice}</p>}
          {invite && ready && (
            <button
              type="button"
              onClick={() => {
                setRecap(clean)
                navigate('/compare')
              }}
              className="glass gradient-border mb-8 flex w-full items-center justify-between gap-4 rounded-2xl px-5 py-4 text-left transition hover:bg-white/10"
            >
              <span>
                <span className="font-script text-2xl text-gradient">Your match is ready.</span>{' '}
                <span className="text-mute">See how you compare with {invite.name ?? 'your friend'}.</span>
              </span>
              <span className="font-display font-semibold">→</span>
            </button>
          )}

          {shots.length > 0 && (
            <div className="mb-8 flex gap-3 overflow-x-auto pb-2">
              {shots.map((s, n) => (
                <figure key={s.url} className="w-28 shrink-0">
                  <img src={s.url} alt={`Screenshot ${n + 1}`} className={`aspect-[9/16] w-full rounded-xl border border-white/10 object-cover ${s.failed ? 'opacity-40' : ''}`} />
                  {s.failed ? (
                    <figcaption className="mt-1.5 text-xs text-video">Couldn't open</figcaption>
                  ) : (
                    <select
                      aria-label={`App for screenshot ${n + 1}`}
                      value={s.source}
                      onChange={(e) => changeSource(n, e.target.value as QuickSource)}
                      className="mt-1.5 w-full rounded-lg border border-white/15 bg-ink-2 px-1.5 py-1 text-xs"
                    >
                      {SOURCES.map((src) => (
                        <option key={src} value={src}>
                          {SOURCE_NAMES[src]}
                        </option>
                      ))}
                    </select>
                  )}
                </figure>
              ))}
            </div>
          )}

          <QuickForm draft={draft} onChange={setDraft} />

          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Button disabled={!ready} onClick={play}>
              ▶ Play my quick recap
            </Button>
            <Button variant="ghost" disabled={!ready} onClick={() => setSharing(true)}>
              Share
            </Button>
            {ready && <InviteButton snapshot={fromQuick(clean)} />}
            <Button variant="ghost" onClick={startOver}>
              Start over
            </Button>
          </div>
          {!ready && <p className="mt-3 text-sm text-mute">Add at least one artist, song, genre or minute count.</p>}
          <ShareSheet open={sharing && ready} options={sharing ? quickOptions(clean) : []} onClose={() => setSharing(false)} />
        </div>
      )}

      <p className="mt-12 max-w-2xl text-sm text-mute">
        Screenshots are read on your device with open-source text recognition (Tesseract). The first time, your browser downloads the reader, about 5 MB. Your
        screenshots are never uploaded or saved.
      </p>
    </div>
  )
}

function PickStep({
  shots,
  onFiles,
  onRemove,
  onRead,
  onManual,
}: {
  shots: Shot[]
  onFiles: (files: File[]) => void
  onRemove: (n: number) => void
  onRead: () => void
  onManual: () => void
}) {
  const input = useRef<HTMLInputElement>(null)
  const [over, setOver] = useState(false)
  const drop = (e: DragEvent) => {
    e.preventDefault()
    setOver(false)
    onFiles(Array.from(e.dataTransfer.files))
  }

  return (
    <div className="mt-10 grid gap-8 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
      <div>
        <div
          role="button"
          tabIndex={0}
          aria-label="Add screenshots"
          onClick={() => input.current?.click()}
          onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), input.current?.click())}
          onDragOver={(e) => (e.preventDefault(), setOver(true))}
          onDragLeave={() => setOver(false)}
          onDrop={drop}
          className={`glass grid min-h-56 cursor-pointer place-items-center rounded-card border-2 border-dashed p-8 text-center transition ${
            over ? 'border-lilac bg-lilac/10' : 'border-white/15 hover:border-white/35'
          }`}
        >
          <div>
            <p className="font-display text-2xl font-semibold">Drop screenshots here</p>
            <p className="mt-2 text-sm text-mute">or tap to choose · PNG or JPEG · up to {MAX_SHOTS}</p>
          </div>
          <input
            ref={input}
            type="file"
            accept="image/*"
            multiple
            hidden
            onChange={(e) => {
              onFiles(Array.from(e.target.files ?? []))
              e.target.value = ''
            }}
          />
        </div>

        {shots.length > 0 && (
          <ul className="mt-5 flex flex-wrap gap-3">
            {shots.map((s, n) => (
              <li key={s.url} className="relative">
                <img src={s.url} alt={`Screenshot ${n + 1}`} className="aspect-[9/16] w-24 rounded-xl border border-white/10 object-cover" />
                <button
                  type="button"
                  aria-label={`Remove screenshot ${n + 1}`}
                  onClick={() => onRemove(n)}
                  className="absolute -right-2 -top-2 grid size-7 place-items-center rounded-full bg-ink-3 text-sm ring-1 ring-white/20 hover:bg-video"
                >
                  ✕
                </button>
              </li>
            ))}
          </ul>
        )}

        <div className="mt-7 flex flex-wrap gap-3">
          <Button disabled={shots.length === 0} onClick={onRead}>
            Read my screenshots
          </Button>
          <Button variant="ghost" onClick={onManual}>
            Fill it in myself
          </Button>
        </div>
      </div>

      <aside className="glass rounded-card p-6">
        <p className="eyebrow">screenshots that work best</p>
        <ul className="mt-4 space-y-3 text-sm">
          {[
            ['The summary card', 'top artists, top songs, minutes and genre on one screen'],
            ['Your top artists', 'the numbered list'],
            ['Your top songs', 'with the artist under each song'],
            ['Minutes listened', 'the big number'],
          ].map(([title, sub]) => (
            <li key={title} className="flex gap-3">
              <span className="mt-1.5 size-2 shrink-0 rounded-full bg-signature" />
              <span>
                <span className="font-semibold">{title}</span> <span className="text-mute">— {sub}</span>
              </span>
            </li>
          ))}
        </ul>
        <p className="mt-5 text-sm text-mute">Full-screen, uncropped screenshots read best. You can fix anything we get wrong.</p>
      </aside>
    </div>
  )
}

function ReadingStep({ step, total }: { step: Extract<Step, { name: 'reading' }>; total: number }) {
  const overall = (step.index + step.progress) / Math.max(1, total)
  return (
    <div className="glass mt-10 rounded-card p-8" role="status" aria-live="polite">
      <p className="font-display text-2xl font-semibold">
        {step.preparing ? 'Getting the reader ready…' : `Reading screenshot ${step.index + 1} of ${total}…`}
      </p>
      <p className="mt-1 text-sm text-mute">{step.preparing ? 'First time only: downloading the text reader (about 5 MB).' : 'On your device. Nothing is uploaded.'}</p>
      <div className="mt-6 h-2 overflow-hidden rounded-full bg-white/10">
        <div className="h-full rounded-full bg-signature transition-[width] duration-300" style={{ width: `${step.preparing ? 4 : Math.max(4, overall * 100)}%` }} />
      </div>
    </div>
  )
}

/* ---------- Review form ---------- */

const field = 'w-full rounded-xl border border-white/12 bg-ink-2/80 px-3.5 py-2.5 text-sm placeholder:text-mute/60 focus:border-lilac focus:outline-none'

const pad = <T,>(list: T[], make: () => T, n = 5): T[] => [...list, ...Array.from({ length: Math.max(0, n - list.length) }, make)].slice(0, n)

function QuickForm({ draft, onChange }: { draft: QuickRecap; onChange: (r: QuickRecap) => void }) {
  const setPlatform = (src: QuickSource, p: QuickPlatform | undefined) => {
    const platforms = { ...draft.platforms }
    if (p) platforms[src] = p
    else delete platforms[src]
    onChange({ ...draft, platforms })
  }

  return (
    <div>
      <label className="inline-flex items-center gap-3">
        <span className="eyebrow">year</span>
        <input
          type="number"
          inputMode="numeric"
          min={2015}
          max={2100}
          value={draft.year}
          onChange={(e) => onChange({ ...draft, year: Number(e.target.value) || draft.year })}
          className={`${field} w-28`}
        />
      </label>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        {SOURCES.map((src) => (
          <PlatformFields key={src} src={src} value={draft.platforms[src]} onChange={(p) => setPlatform(src, p)} />
        ))}
      </div>
    </div>
  )
}

function PlatformFields({ src, value, onChange }: { src: QuickSource; value?: QuickPlatform; onChange: (p: QuickPlatform | undefined) => void }) {
  const on = !!value
  const p = value ?? emptyPlatform()
  const artists = pad(p.artists, () => '')
  const songs = pad<QuickSong>(p.songs, () => ({ title: '' }))
  const accent = src === 'spotify' ? 'text-gradient-music' : 'text-gradient-video'

  return (
    <section className={`glass rounded-card p-6 transition ${on ? '' : 'opacity-60'}`}>
      <label className="flex cursor-pointer items-center justify-between gap-3">
        <span className={`font-display text-2xl font-semibold ${accent}`}>{SOURCE_NAMES[src]}</span>
        <span className="flex items-center gap-2 text-sm text-mute">
          {on ? 'Included' : 'Not included'}
          <input type="checkbox" checked={on} onChange={(e) => onChange(e.target.checked ? emptyPlatform() : undefined)} className="size-5 accent-lilac" />
        </span>
      </label>

      {on && (
        <div className="mt-5 space-y-5">
          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="eyebrow">minutes</span>
              <input
                type="number"
                inputMode="numeric"
                min={0}
                placeholder="e.g. 48213"
                value={p.minutes ?? ''}
                onChange={(e) => onChange({ ...p, minutes: e.target.value ? Number(e.target.value) : null })}
                className={`${field} mt-1.5`}
              />
            </label>
            <label className="block">
              <span className="eyebrow">top genre</span>
              <input placeholder="e.g. Indie Pop" value={p.genre ?? ''} onChange={(e) => onChange({ ...p, genre: e.target.value || null })} className={`${field} mt-1.5`} />
            </label>
          </div>

          <fieldset>
            <legend className="eyebrow">top artists</legend>
            <ol className="mt-1.5 space-y-2">
              {artists.map((a, n) => (
                <li key={n} className="flex items-center gap-2">
                  <span className="w-5 text-right font-mono text-xs text-mute">{n + 1}</span>
                  <input
                    aria-label={`Artist ${n + 1}`}
                    value={a}
                    onChange={(e) => onChange({ ...p, artists: artists.map((x, i) => (i === n ? e.target.value : x)) })}
                    className={field}
                  />
                </li>
              ))}
            </ol>
          </fieldset>

          <fieldset>
            <legend className="eyebrow">top songs</legend>
            <ol className="mt-1.5 space-y-2">
              {songs.map((s, n) => (
                <li key={n} className="flex items-center gap-2">
                  <span className="w-5 text-right font-mono text-xs text-mute">{n + 1}</span>
                  <input
                    aria-label={`Song ${n + 1}`}
                    placeholder="Song"
                    value={s.title}
                    onChange={(e) => onChange({ ...p, songs: songs.map((x, i) => (i === n ? { ...x, title: e.target.value } : x)) })}
                    className={field}
                  />
                  <input
                    aria-label={`Artist of song ${n + 1}`}
                    placeholder="Artist"
                    value={s.artist ?? ''}
                    onChange={(e) => onChange({ ...p, songs: songs.map((x, i) => (i === n ? { ...x, artist: e.target.value } : x)) })}
                    className={field}
                  />
                </li>
              ))}
            </ol>
          </fieldset>
        </div>
      )}
    </section>
  )
}
