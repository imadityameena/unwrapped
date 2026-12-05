import { useCallback, useMemo } from 'react'
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { StoryPlayer } from '../components/story/StoryPlayer'
import { buildSlides } from '../components/story/slides'
import { computeInsights } from '../lib/insights/compute'
import { useDatasetStore } from '../store/datasetStore'

/** Full-screen story for one year: /story?year=2026 (defaults to the newest year). */
export default function Story() {
  const { status, dataset } = useDatasetStore()
  const [params] = useSearchParams()
  const navigate = useNavigate()

  const asked = Number(params.get('year'))
  const year = dataset?.years.some((y) => y.year === asked) ? asked : (dataset?.years[0]?.year ?? null)
  const slides = useMemo(() => (dataset && year !== null ? buildSlides(computeInsights(dataset, year)) : null), [dataset, year])
  const close = useCallback(() => navigate(`/recap?year=${year}`), [navigate, year])

  if (status === 'loading' || status === 'processing') return null
  if (!slides) return <Navigate to="/upload" replace />

  return <StoryPlayer key={year} slides={slides} label={`unwrapped · ${year}`} onClose={close} />
}
