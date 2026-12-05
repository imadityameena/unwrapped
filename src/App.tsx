import { Suspense, lazy, useEffect } from 'react'
import { MotionConfig } from 'motion/react'
import { Route, Routes, useLocation } from 'react-router-dom'
import { Layout } from './components/layout/Layout'
import Landing from './pages/Landing'
import { LinkButton } from './components/ui/Button'
import { useDatasetStore } from './store/datasetStore'
import { setMood, startOnFirstGesture } from './lib/ambient'

// Everything past the first screens loads on demand, so the landing page stays light.
const Upload = lazy(() => import('./pages/Upload'))
const Processing = lazy(() => import('./pages/Processing'))
const Recap = lazy(() => import('./pages/Recap'))
const Story = lazy(() => import('./pages/Story'))
const Share = lazy(() => import('./pages/Share'))
const Quick = lazy(() => import('./pages/Quick'))
const QuickStory = lazy(() => import('./pages/QuickStory'))
const Guide = lazy(() => import('./pages/Guide'))
const Faq = lazy(() => import('./pages/Faq'))
const Privacy = lazy(() => import('./pages/Privacy'))
const Compare = lazy(() => import('./pages/Compare'))

/** Pages people usually open next. Fetched while the browser is idle so navigating feels instant. */
const PREFETCH = [
  () => import('./pages/Upload'),
  () => import('./pages/Guide'),
  () => import('./pages/Processing'),
  () => import('./pages/Recap'),
  () => import('./pages/Story'),
  () => import('./pages/Share'),
]

function prefetchPages() {
  const conn = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection
  if (conn?.saveData || /(^|-)2g$/.test(conn?.effectiveType ?? '')) return () => {}
  const run = () => PREFETCH.forEach((load) => load().catch(() => {}))
  if ('requestIdleCallback' in window) {
    const handle = requestIdleCallback(run, { timeout: 5000 })
    return () => cancelIdleCallback(handle)
  }
  const handle = setTimeout(run, 3000)
  return () => clearTimeout(handle)
}

const TITLES: Record<string, string> = {
  '/': 'Unwrapped — Your whole year, one story',
  '/upload': 'Upload your exports · Unwrapped',
  '/processing': 'Reading your data… · Unwrapped',
  '/recap': 'Your recap · Unwrapped',
  '/story': 'Your story · Unwrapped',
  '/share': 'Share cards · Unwrapped',
  '/quick': 'Quick Mode · Unwrapped',
  '/quick/story': 'Your quick story · Unwrapped',
  '/guide': 'Get your data · Unwrapped',
  '/faq': 'FAQ · Unwrapped',
  '/privacy': 'Privacy · Unwrapped',
  '/compare': 'Music match · Unwrapped',
}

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
  const { pathname } = useLocation()

  useEffect(() => {
    restore()
  }, [restore])

  useEffect(prefetchPages, [])
  // Background music: starts on the first tap or key press, keeps playing across pages.
  useEffect(startOnFirstGesture, [])
  // The recap and its story get their own groove; everywhere else, the calm music.
  useEffect(() => {
    setMood(/^\/(recap|story|quick\/story)(\/|$)/.test(pathname) ? 'recap' : 'calm')
  }, [pathname])

  useEffect(() => {
    document.title = TITLES[pathname.replace(/\/+$/, '') || '/'] ?? 'Nothing here · Unwrapped'
  }, [pathname])

  return (
    <MotionConfig reducedMotion="user">
      <Routes>
        <Route
          path="story"
          element={
            <Suspense fallback={null}>
              <Story />
            </Suspense>
          }
        />
        <Route
          path="quick/story"
          element={
            <Suspense fallback={null}>
              <QuickStory />
            </Suspense>
          }
        />
        <Route element={<Layout />}>
          <Route index element={<Landing />} />
          <Route path="upload" element={<Upload />} />
          <Route path="processing" element={<Processing />} />
          <Route path="recap" element={<Recap />} />
          <Route path="share" element={<Share />} />
          <Route path="quick" element={<Quick />} />
          <Route path="guide" element={<Guide />} />
          <Route path="faq" element={<Faq />} />
          <Route path="privacy" element={<Privacy />} />
          <Route path="compare" element={<Compare />} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </MotionConfig>
  )
}
