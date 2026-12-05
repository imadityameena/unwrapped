import { Suspense, useEffect } from 'react'
import { Link, NavLink, Outlet } from 'react-router-dom'
import { Logo } from '../ui/Logo'
import { MusicToggle } from './MusicToggle'
import { CONTACT_EMAIL, FEEDBACK_URL } from '../../lib/links'

/** Slow-moving colour glow behind every page. */
function Aurora() {
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 overflow-hidden">
      <div className="blob absolute -left-40 -top-32 h-[34rem] w-[34rem] animate-aurora bg-music/25" />
      <div className="blob absolute -right-40 top-24 h-[36rem] w-[36rem] animate-aurora bg-rose/25 [animation-delay:-7s]" />
      <div className="blob absolute bottom-[-12rem] left-1/4 h-[32rem] w-[40rem] animate-aurora bg-violet/30 [animation-delay:-14s]" />
      <div className="blob absolute right-1/4 top-1/2 h-72 w-72 animate-aurora bg-peach/15 [animation-delay:-4s]" />
      {/* Fade to ink at the bottom so long pages stay readable */}
      <div className="absolute inset-0 bg-gradient-to-b from-transparent via-ink/30 to-ink/80" />
    </div>
  )
}

const navClass = ({ isActive }: { isActive: boolean }) =>
  `whitespace-nowrap rounded-full px-2.5 py-1.5 transition sm:px-3 hover:text-paper ${isActive ? 'bg-white/10 text-paper' : ''}`

/** Feeds the pointer position to whichever .spotlight card is under it. */
function useSpotlight() {
  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      const el = (e.target as Element | null)?.closest?.('.spotlight') as HTMLElement | null
      if (!el) return
      const r = el.getBoundingClientRect()
      el.style.setProperty('--x', `${e.clientX - r.left}px`)
      el.style.setProperty('--y', `${e.clientY - r.top}px`)
    }
    window.addEventListener('pointermove', onMove, { passive: true })
    return () => window.removeEventListener('pointermove', onMove)
  }, [])
}

export function Layout() {
  useSpotlight()
  return (
    <div className="relative flex min-h-dvh flex-col overflow-x-clip">
      <Aurora />

      <header className="sticky top-0 z-20 border-b border-white/5 bg-ink/40 backdrop-blur-xl">
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between px-5 py-3.5 sm:px-8">
          <Logo />
          <nav className="flex items-center gap-1 text-sm text-mute">
            <NavLink to="/guide" className={navClass}>
              <span className="sm:hidden">Guide</span>
              <span className="hidden sm:inline">Get your data</span>
            </NavLink>
            <NavLink to="/faq" className={navClass}>
              FAQ
            </NavLink>
            <NavLink to="/privacy" className={navClass}>
              Privacy
            </NavLink>
            <MusicToggle />
          </nav>
        </div>
      </header>

      <main className="relative z-10 flex-1">
        {/* Pages load on demand; the header and footer stay put meanwhile. */}
        <Suspense fallback={<div className="min-h-[60vh]" />}>
          <Outlet />
        </Suspense>
      </main>

      <footer className="relative z-10 mx-auto w-full max-w-6xl px-5 pt-10 text-xs text-mute sm:px-8">
        <div className="flex flex-col gap-2 border-t border-white/10 pt-6 sm:flex-row sm:items-center sm:justify-between">
          <p>Works with your Spotify and YouTube data. Not affiliated with Spotify or Google.</p>
          <p>
            Made with <span className="font-script text-base text-gradient">love</span> · your files never leave your device.
          </p>
        </div>
        <nav aria-label="More" className="mt-4 flex flex-wrap gap-x-5 gap-y-2">
          <Link to="/quick" className="hover:text-paper">
            Quick Mode
          </Link>
          <Link to="/faq" className="hover:text-paper">
            FAQ
          </Link>
          <Link to="/privacy" className="hover:text-paper">
            Privacy
          </Link>
          <a href={FEEDBACK_URL} target="_blank" rel="noreferrer" className="hover:text-paper">
            Feedback & bugs ↗
          </a>
          <a href={`mailto:${CONTACT_EMAIL}`} className="hover:text-paper">
            Contact: <span className="text-paper/80">{CONTACT_EMAIL}</span>
          </a>
        </nav>
        {/* Oversized wordmark, cropped by the page edge */}
        <p
          aria-hidden
          className="pointer-events-none mt-8 select-none bg-gradient-to-b from-white/[0.13] to-transparent bg-clip-text text-center font-display text-[16vw] font-bold leading-[0.78] tracking-tighter text-transparent xl:text-[11.5rem]"
        >
          unwrapped
        </p>
      </footer>
    </div>
  )
}
