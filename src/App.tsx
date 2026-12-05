import { useEffect } from 'react'
import { MotionConfig } from 'motion/react'
import { Route, Routes } from 'react-router-dom'
import { Layout } from './components/layout/Layout'
import Landing from './pages/Landing'
import Upload from './pages/Upload'
import Processing from './pages/Processing'
import Recap from './pages/Recap'
import Story from './pages/Story'
import Share from './pages/Share'
import Quick from './pages/Quick'
import QuickStory from './pages/QuickStory'
import Guide from './pages/Guide'
import Privacy from './pages/Privacy'
import { LinkButton } from './components/ui/Button'
import { useDatasetStore } from './store/datasetStore'

function NotFound() {
  return (
    <div className="mx-auto max-w-xl px-5 pt-20 text-center">
      <h1 className="font-display text-6xl font-semibold">Nothing here.</h1>
      <LinkButton to="/" className="mt-8">
        Back home
      </LinkButton>
    </div>
  )
}

export default function App() {
  const restore = useDatasetStore((s) => s.restore)
  useEffect(() => {
    restore()
  }, [restore])

  return (
    <MotionConfig reducedMotion="user">
      <Routes>
        <Route path="story" element={<Story />} />
        <Route path="quick/story" element={<QuickStory />} />
        <Route element={<Layout />}>
          <Route index element={<Landing />} />
          <Route path="upload" element={<Upload />} />
          <Route path="processing" element={<Processing />} />
          <Route path="recap" element={<Recap />} />
          <Route path="share" element={<Share />} />
          <Route path="quick" element={<Quick />} />
          <Route path="guide" element={<Guide />} />
          <Route path="privacy" element={<Privacy />} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </MotionConfig>
  )
}
