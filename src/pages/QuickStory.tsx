import { useCallback, useMemo } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { StoryPlayer } from '../components/story/StoryPlayer'
import { buildQuickSlides } from '../components/story/quickSlides'
import { useQuickStore } from '../store/quickStore'

export default function QuickStory() {
  const recap = useQuickStore((s) => s.recap)
  const navigate = useNavigate()
  const slides = useMemo(() => (recap ? buildQuickSlides(recap) : null), [recap])
  const close = useCallback(() => navigate('/quick'), [navigate])

  if (!recap || !slides) return <Navigate to="/quick" replace />
  return <StoryPlayer slides={slides} label={`unwrapped · ${recap.year}`} onClose={close} />
}
