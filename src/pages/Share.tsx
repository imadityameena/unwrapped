import { useEffect, useMemo, useState } from 'react'
import { Navigate, useSearchParams } from 'react-router-dom'
import { ShareSheet } from '../components/share/ShareSheet'
import { Button, LinkButton } from '../components/ui/Button'
import { Reveal } from '../components/ui/Reveal'
import { computeInsights } from '../lib/insights/compute'
import type { Insights } from '../lib/insights/types'
import { CARD_TYPE, availableCards, cardFileName, cardToBlob, renderCard, type CardDef } from '../lib/share/cards'
import { canShareFiles, download, share } from '../lib/share/actions'
import { captionFor } from '../lib/share/captions'
import type { CardStyleId } from '../lib/share/draw'
import { useDatasetStore } from '../store/datasetStore'

interface Made {
  url: string
  file: File
}

export default function Share() {
  const { status, dataset } = useDatasetStore()
  const [params, setParams] = useSearchParams()

  const asked = Number(params.get('year'))
  const year = dataset?.years.some((y) => y.year === asked) ? asked : (dataset?.years[0]?.year ?? null)
  const insights = useMemo(() => (dataset && year !== null ? computeInsights(dataset, year) : null), [dataset, year])

  if (status === 'loading' || status === 'processing') return null
  if (!dataset || !insights) return <Navigate to="/upload" replace />

  return (
    <div className="mx-auto max-w-6xl px-5 pb-16 pt-8 sm:px-8">
      <Reveal>
        <p className="eyebrow">share cards</p>
        <h1 className="mt-3 font-display text-[clamp(2.8rem,8vw,5.5rem)] font-semibold leading-[0.95] tracking-tight">
          Post your <span className="inline-block -rotate-2 font-script text-[1.15em] font-normal tracking-normal text-gradient">year.</span>
        </h1>
        <p className="mt-5 max-w-2xl text-lg text-mute">
          Perfectly sized for Instagram, WhatsApp and Snapchat stories. Made just for you, and private until you share them.
          {' '}Tap Share to post to Instagram, WhatsApp, X and more.
        </p>
        {dataset.demo && (
          <p className="mt-4 text-sm text-mute">
            <span className="font-script text-lg text-gradient">Sample data:</span> these cards say “sample data” in the footer.
          </p>
        )}

        {dataset.years.length > 1 && (
          <div className="mt-6 flex flex-wrap gap-2" role="tablist" aria-label="Year">
            {dataset.years.map((y) => (
              <button
                key={y.year}
                role="tab"
                aria-selected={y.year === insights.year}
                onClick={() => setParams({ year: String(y.year) }, { replace: true })}
                className={`rounded-full px-4 py-1.5 font-display text-sm font-semibold transition ${
                  y.year === insights.year ? 'bg-signature text-ink' : 'border border-white/15 bg-white/5 text-mute hover:text-paper'
                }`}
              >
                {y.year}
              </button>
            ))}
          </div>
        )}
      </Reveal>

      {/* Keyed by year so switching years starts a fresh set of cards. */}
      <CardGrid key={insights.year} insights={insights} demo={!!dataset.demo} />
    </div>
  )
}

function CardGrid({ insights, demo }: { insights: Insights; demo: boolean }) {
  const cards = useMemo(() => availableCards(insights), [insights])
  const [made, setMade] = useState<Partial<Record<string, Made>>>({})
  const [error, setError] = useState<string | null>(null)
  const [zipping, setZipping] = useState(false)
  const [sharing, setSharing] = useState<string | null>(null)
  // The panel reuses the cards already drawn on this page.
  const options = useMemo(
    () =>
      cards.flatMap((c) => {
        const m = made[c.id]
        return m
          ? [
              {
                id: c.id,
                title: c.title,
                text: captionFor(c.id, insights),
                // The card already on the page, or drawn again in a picked color theme.
                make: async (style?: CardStyleId) =>
                  !style || style === 'original'
                    ? m.file
                    : new File([await cardToBlob(await renderCard(c.id, insights, { demo, host: location.host, style }))], cardFileName(c.id, insights.year), { type: CARD_TYPE }),
              },
            ]
          : []
      }),
    [cards, made, insights, demo],
  )

  useEffect(() => {
    let cancelled = false
    const urls: string[] = []
    ;(async () => {
      try {
        for (const card of cards) {
          const blob = await cardToBlob(await renderCard(card.id, insights, { demo, host: location.host }))
          if (cancelled) return
          const url = URL.createObjectURL(blob)
          urls.push(url)
          const file = new File([blob], cardFileName(card.id, insights.year), { type: CARD_TYPE })
          setMade((m) => ({ ...m, [card.id]: { url, file } }))
        }
      } catch (e) {
        if (!cancelled) setError((e as Error).message || 'Could not draw the cards.')
      }
    })()
    return () => {
      cancelled = true
      urls.forEach((u) => URL.revokeObjectURL(u))
    }
  }, [cards, insights, demo])

  const files = cards.map((c) => made[c.id]?.file).filter((f): f is File => Boolean(f))
  const ready = files.length === cards.length

  const downloadAll = async () => {
    setZipping(true)
    try {
      const { default: JSZip } = await import('jszip')
      const zip = new JSZip()
      files.forEach((f) => zip.file(f.name, f))
      download(await zip.generateAsync({ type: 'blob' }), `unwrapped-${insights.year}-cards.zip`)
    } finally {
      setZipping(false)
    }
  }

  return (
    <>
      <div className="mt-8 flex flex-wrap gap-3">
        {canShareFiles && (
          <Button disabled={!ready} onClick={() => share(files)}>
            Share all
          </Button>
        )}
        <Button variant={canShareFiles ? 'ghost' : 'primary'} disabled={!ready || zipping} onClick={downloadAll}>
          {zipping ? 'Zipping…' : 'Download all (.zip)'}
        </Button>
        <LinkButton variant="ghost" to={`/story?year=${insights.year}`}>
          Play story
        </LinkButton>
        <LinkButton variant="ghost" to={`/recap?year=${insights.year}`}>
          Back to recap
        </LinkButton>
      </div>

      {error && <p className="mt-6 rounded-2xl border border-video/40 bg-video/10 px-5 py-4 text-sm">{error}</p>}

      <div className="mt-10 grid grid-cols-2 gap-x-4 gap-y-8 sm:gap-x-6 md:grid-cols-3 lg:grid-cols-4">
        {cards.map((card, n) => (
          <Reveal key={card.id} delay={(n % 4) * 0.06}>
            <CardPreview card={card} made={made[card.id]} onShare={() => setSharing(card.id)} />
          </Reveal>
        ))}
      </div>
      <ShareSheet open={sharing !== null} options={options} initial={sharing ?? undefined} onClose={() => setSharing(null)} />
    </>
  )
}

function CardPreview({ card, made, onShare }: { card: CardDef; made?: Made; onShare: () => void }) {
  return (
    <figure>
      <div className="aspect-[9/16] overflow-hidden rounded-[1.4rem] border border-white/10 bg-white/5 shadow-[0_24px_60px_-24px_rgb(0_0_0/0.7)] transition duration-300 hover:-translate-y-1">
        {made ? (
          <img src={made.url} alt={`${card.title} card`} className="size-full object-cover" />
        ) : (
          <div className="size-full animate-pulse bg-white/5" aria-label="Drawing card…" />
        )}
      </div>
      <figcaption className="mt-3 flex flex-col items-start gap-2 lg:flex-row lg:items-center lg:justify-between">
        <span className="font-display text-sm font-semibold sm:text-base">{card.title}</span>
        <span className="flex gap-1.5">
          <SmallButton disabled={!made} onClick={onShare}>
            Share
          </SmallButton>
          <SmallButton disabled={!made} onClick={() => made && download(made.file, made.file.name)}>
            Save
          </SmallButton>
        </span>
      </figcaption>
    </figure>
  )
}

function SmallButton({ children, disabled, onClick }: { children: string; disabled: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className="rounded-full border border-white/15 bg-white/5 px-3 py-1 font-display text-xs font-semibold transition hover:border-white/40 hover:bg-white/10 disabled:opacity-40"
    >
      {children}
    </button>
  )
}
