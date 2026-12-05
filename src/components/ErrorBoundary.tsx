import { Component, type ErrorInfo, type ReactNode } from 'react'
import { deleteAllData } from '../lib/storage/db'

/** After a new deploy, old pages may ask for code chunks that no longer exist. One reload fixes it. */
const STALE_CHUNK = /dynamically imported module|Importing a module script failed|error loading dynamically imported module/i
const RELOADED_KEY = 'unwrapped-reloaded-for-chunk'

interface State {
  error: Error | null
}

/** Last line of defence: a friendly screen instead of a blank page. */
export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { error: null }

  static getDerivedStateFromError(error: Error): State {
    return { error }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    if (STALE_CHUNK.test(error.message) && !sessionStorage.getItem(RELOADED_KEY)) {
      sessionStorage.setItem(RELOADED_KEY, '1')
      location.reload()
      return
    }
    console.error(error, info.componentStack)
  }

  private reset = async () => {
    try {
      await deleteAllData()
    } finally {
      sessionStorage.clear()
      location.assign('/')
    }
  }

  render() {
    if (!this.state.error) return this.props.children
    return (
      <div className="grid min-h-dvh place-items-center bg-ink px-6 text-center text-paper">
        <div className="max-w-md">
          <p className="font-script text-4xl text-gradient">Oops.</p>
          <h1 className="mt-2 font-display text-4xl font-semibold tracking-tight">Something went wrong.</h1>
          <p className="mt-4 text-mute">
            Try reloading. If it keeps happening, your saved results may be damaged: deleting them and starting over usually fixes it.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={() => location.reload()}
              className="rounded-full bg-signature px-6 py-3.5 font-display font-semibold text-ink"
            >
              Reload
            </button>
            <button
              type="button"
              onClick={this.reset}
              className="rounded-full border border-white/15 bg-white/5 px-6 py-3.5 font-display font-semibold"
            >
              Delete my data and start over
            </button>
          </div>
        </div>
      </div>
    )
  }
}
