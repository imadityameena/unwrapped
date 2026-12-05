import { useSyncExternalStore } from 'react'
import { musicState, onMusicChange, setMusic, startMusic } from '../../lib/ambient'

/**
 * Background music on/off, with little equalizer bars while it plays. Before the browser allows
 * sound (until the first tap), it shows as on and waiting, not muted.
 */
export function MusicToggle() {
  const state = useSyncExternalStore(onMusicChange, musicState, () => 'waiting' as const)
  const on = state !== 'off'
  return (
    <button
      type="button"
      onClick={() => (state === 'waiting' ? startMusic() : setMusic(!on))}
      aria-pressed={on}
      aria-label={on ? 'Turn background music off' : 'Turn background music on'}
      title={state === 'waiting' ? 'Music starts when you tap anywhere' : on ? 'Music on' : 'Music off'}
      className="ml-1 flex h-8 items-center gap-2 rounded-full border border-white/10 px-2.5 text-xs text-mute transition hover:border-white/30 hover:text-paper"
    >
      <span className="flex h-3.5 items-end gap-[2px]" aria-hidden>
        {[0, 1, 2, 3].map((n) => (
          <span
            key={n}
            className={`w-[3px] origin-bottom rounded-full bg-signature ${state === 'on' ? 'animate-eq' : state === 'waiting' ? 'animate-pulse' : 'opacity-40'}`}
            style={state === 'on' ? { animationDelay: `${n * -0.27}s`, height: '100%' } : { height: `${[40, 70, 50, 30][n]}%` }}
          />
        ))}
      </span>
      <span className="hidden sm:inline">{on ? 'Music' : 'Muted'}</span>
    </button>
  )
}
