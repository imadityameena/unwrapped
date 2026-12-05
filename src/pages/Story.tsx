import { useCallback, useMemo, useState } from 'react'
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { ShareSheet } from '../components/share/ShareSheet'
import { StoryPlayer } from '../components/story/StoryPlayer'
import { buildSlides } from '../components/story/slides'
import { computeInsights } from '../lib/insights/compute'
import { cardForSlide, cardOptions } from '../lib/share/options'
import { useDatasetStore } from '../store/datasetStore'

/** Full-screen story for one year: /story?year=2026 (defaults to the newest year). */
export default function Story() {
  const { status, dataset } = useDatasetStore()
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const [sharing, setSharing] = useState<string | null>(null)

  const asked = Number(params.get('year'))
  const year = dataset?.years.some((y) => y.year === asked) ? asked : (dataset?.years[0]?.year ?? null)
  const insights = useMemo(() => (dataset && year !== null ? computeInsights(dataset, year) : null), [dataset, year])
  const slides = useMemo(() => (insights ? buildSlides(insights) : null), [insights])
  const options = useMemo(() => (insights ? cardOptions(insights, !!dataset?.demo) : []), [insights, dataset?.demo])
  const close = useCallback(() => navigate(`/recap?year=${year}`), [navigate, year])
  const closeShare = useCallback(() => setSharing(null), [])

  if (status === 'loading' || status === 'processing') return null
  if (!slides) return <Navigate to="/upload" replace />

  return (
    <>
      <StoryPlayer
        key={year}
        slides={slides}
        label={`unwrapped · ${year}`}
        onClose={close}
        onShare={(slide) => setSharing(cardForSlide(slide.id, options))}
        suspended={sharing !== null}
      />
      <ShareSheet open={sharing !== null} options={options} initial={sharing ?? undefined} onClose={closeShare} />
    </>
  )
}
