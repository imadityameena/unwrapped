import { Link, Outlet } from 'react-router-dom'
import { Logo } from '../ui/Logo'

export function Layout() {
  return (
    <div className="relative flex min-h-dvh flex-col overflow-x-clip">
      <header className="relative z-10 mx-auto flex w-full max-w-6xl items-center justify-between px-5 py-5 sm:px-8">
        <Logo />
        <nav className="flex items-center gap-5 text-sm text-mute">
          <Link to="/guide" className="hover:text-paper">
            Get your data
          </Link>
          <Link to="/privacy" className="hover:text-paper">
            Privacy
          </Link>
        </nav>
      </header>

      <main className="relative z-10 flex-1">
        <Outlet />
      </main>

      <footer className="relative z-10 mx-auto w-full max-w-6xl px-5 py-10 text-xs text-mute sm:px-8">
        <div className="flex flex-col gap-2 border-t border-line pt-6 sm:flex-row sm:justify-between">
          <p>Works with your Spotify and YouTube data. Not affiliated with Spotify or Google.</p>
          <p>Your files never leave your device.</p>
        </div>
      </footer>
    </div>
  )
}
