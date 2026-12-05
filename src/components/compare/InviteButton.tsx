import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { inviteUrl, type Snapshot } from '../../lib/compare/snapshot'
import { PLATFORMS, copyText } from '../../lib/share/platforms'
import { Button } from '../ui/Button'

const NAME_KEY = 'unwrapped.name'
const CHAT_APPS = PLATFORMS.filter((p) => p.id === 'whatsapp' || p.id === 'x' || p.id === 'telegram')

/** "Compare with a friend": sends a link that lets a friend see how their year matches yours. */
export function InviteButton({ snapshot, variant = 'ghost', label = 'Compare with a friend' }: { snapshot: Snapshot; variant?: 'primary' | 'ghost'; label?: string }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <Button variant={variant} onClick={() => setOpen(true)}>
        <svg viewBox="0 0 24 24" className="size-4" aria-hidden>
          <circle cx="9" cy="12" r="5" stroke="currentColor" strokeWidth="2" fill="none" />
          <circle cx="15" cy="12" r="5" stroke="currentColor" strokeWidth="2" fill="none" />
        </svg>
        {label}
      </Button>
      {createPortal(<AnimatePresence>{open && <Dialog snapshot={snapshot} onClose={() => setOpen(false)} />}</AnimatePresence>, document.body)}
    </>
  )
}

function Dialog({ snapshot, onClose }: { snapshot: Snapshot; onClose: () => void }) {
  const [name, setName] = useState(() => {
    try {
      return localStorage.getItem(NAME_KEY) ?? ''
    } catch {
      return ''
    }
  })
  const [note, setNote] = useState<string | null>(null)
  const box = useRef<HTMLDivElement>(null)

  useEffect(() => {
    box.current?.querySelector('input')?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        onClose()
      }
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [onClose])

  const link = () => {
    const n = name.trim().slice(0, 24)
    try {
      localStorage.setItem(NAME_KEY, n)
    } catch {
      /* not remembered, that's fine */
    }
    return inviteUrl({ ...snapshot, name: n || undefined })
  }
  const text = `How similar is our music taste? I unwrapped my ${snapshot.year}, now compare yours with mine:`

  const send = (id: string) => {
    const url = link()
    const app = CHAT_APPS.find((p) => p.id === id)!
    window.open(app.intent!(text, url), '_blank', 'noopener,noreferrer')
  }
  const more = async () => {
    try {
      await navigator.share({ text, url: link() })
    } catch {
      /* closed */
    }
  }
  const copy = async () => setNote((await copyText(link())) ? 'Link copied. Send it to a friend.' : 'Couldn’t reach the clipboard.')

  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center sm:items-center sm:p-6">
      <motion.div aria-hidden className="absolute inset-0 bg-black/60" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} />
      <motion.div
        ref={box}
        role="dialog"
        aria-modal="true"
        aria-label="Compare with a friend"
        initial={{ y: 40, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 40, opacity: 0 }}
        transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
        className="relative w-full rounded-t-[1.75rem] border border-white/10 bg-ink-2 px-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-6 sm:max-w-md sm:rounded-[1.75rem] sm:p-8"
      >
        <h2 className="font-display text-2xl font-semibold tracking-tight">
          How alike is your <span className="font-script font-normal text-gradient">taste?</span>
        </h2>
        <p className="mt-2 text-sm text-mute">
          Send a link. Your friend makes their recap and sees your music match. The link holds only your top 5 artists and songs, minutes and genre.
        </p>
        <label className="mt-5 block">
          <span className="eyebrow">your first name (optional)</span>
          <input
            value={name}
            maxLength={24}
            onChange={(e) => setName(e.target.value)}
            placeholder="So they know who it's from"
            className="mt-1.5 w-full rounded-xl border border-white/15 bg-white/5 px-4 py-3 text-paper outline-none placeholder:text-mute/60 focus:border-lilac"
          />
        </label>
        <div className="mt-5 grid grid-cols-3 gap-2">
          {CHAT_APPS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => send(p.id)}
              className="flex flex-col items-center gap-1.5 rounded-2xl border border-white/10 bg-white/5 py-3 text-xs transition hover:bg-white/10"
            >
              <svg viewBox="0 0 24 24" className="size-6" aria-hidden>
                <path d={p.icon.path} fill={`#${p.icon.hex === '000000' ? 'ffffff' : p.icon.hex}`} />
              </svg>
              {p.id === 'whatsapp' ? 'WhatsApp' : p.name}
            </button>
          ))}
        </div>
        <div className="mt-3 flex gap-2">
          <Button className="flex-1 !py-3 !text-sm" onClick={copy}>
            Copy link
          </Button>
          {'share' in navigator && (
            <Button variant="ghost" className="flex-1 !py-3 !text-sm" onClick={more}>
              More apps
            </Button>
          )}
        </div>
        <p className="mt-3 min-h-5 text-sm text-mute" aria-live="polite">
          {note}
        </p>
        <button type="button" onClick={onClose} aria-label="Close" className="absolute right-4 top-4 grid size-9 place-items-center rounded-full transition hover:bg-white/10">
          <svg viewBox="0 0 24 24" className="size-5" aria-hidden>
            <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
          </svg>
        </button>
      </motion.div>
    </div>
  )
}
