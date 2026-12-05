import { useCallback, useMemo, useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { ShareSheet } from '../components/share/ShareSheet'
import { StoryPlayer } from '../components/story/StoryPlayer'
import { buildQuickSlides } from '../components/story/quickSlides'
import { quickOptions } from '../lib/share/options'
import { useQuickStore } from '../store/quickStore'

export default function QuickStory() {
  const recap = useQuickStore((s) => s.recap)
  const navigate = useNavigate()
  const [sharing, setSharing] = useState(false)
  const slides = useMemo(() => (recap ? buildQuickSlides(recap) : null), [recap])
  const options = useMemo(() => (recap ? quickOptions(recap) : []), [recap])
  const close = useCallback(() => navigate('/quick'), [navigate])
  const closeShare = useCallback(() => setSharing(false), [])

  if (!recap || !slides) return <Navigate to="/quick" replace />
  return (
    <>
      <StoryPlayer slides={slides} label={`unwrapped · ${recap.year}`} onClose={close} onShare={() => setSharing(true)} suspended={sharing} />
      <ShareSheet open={sharing} options={options} onClose={closeShare} />
    </>
  )
}
