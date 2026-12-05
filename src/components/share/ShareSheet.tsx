import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { canShareFiles, download } from '../../lib/share/actions'
import { shareUrl } from '../../lib/share/captions'
import { CARD_STYLES, type CardStyleId } from '../../lib/share/draw'
import { PLATFORMS, copyText, shareAnywhere, shareTo, type Platform } from '../../lib/share/platforms'

export interface ShareOption {
  id: string
  title: string
  /** Post text for this card (the site link is added when sharing). */
  text: string
  /** Draws the card, in a picked color theme if given. */
  make: (style?: CardStyleId) => Promise<File>
}

interface Made {
  file: File
  url: string
}

/**
 * Share panel: a card preview and one button per app. A bottom sheet on phones, a dialog on
 * computers. Cards are drawn when picked and kept, so the share itself runs straight from
 * the tap (browsers only open the share sheet in direct response to one).
 */
export function ShareSheet({ open, options, initial, onClose }: { open: boolean; options: ShareOption[]; initial?: string; onClose: () => void }) {
  return createPortal(
    <AnimatePresence>{open && options.length > 0 && <Panel key="share" options={options} initial={initial} onClose={onClose} />}</AnimatePresence>,
    document.body,
  )
}

function Panel({ options, initial, onClose }: { options: ShareOption[]; initial?: string; onClose: () => void }) {
  const [pickedId, setPickedId] = useState(() => (options.some((o) => o.id === initial) ? initial! : options[0].id))
  const [made, setMade] = useState<Record<string, Made>>({})
  const [failed, setFailed] = useState<string | null>(null)
  const [style, setStyle] = useState<CardStyleId>('original')
  const [note, setNote] = useState<string | null>(null)
  const urls = useRef<string[]>([])
  const dialog = useRef<HTMLDivElement>(null)

  const picked = options.find((o) => o.id === pickedId) ?? options[0]
  // Each card is drawn once per color theme, and kept.
  const key = `${picked.id}:${style}`
  const current = made[key]

  useEffect(() => {
    if (made[key]) return
    let cancelled = false
    picked
      .make(style)
      .then((file) => {
        if (cancelled) return
        const url = URL.createObjectURL(file)
        urls.current.push(url)
        setMade((m) => ({ ...m, [key]: { file, url } }))
      })
      .catch(() => !cancelled && setFailed(key))
    return () => {
      cancelled = true
    }
  }, [picked, made, key, style])

  useEffect(() => {
    const list = urls.current
    return () => list.forEach((u) => URL.revokeObjectURL(u))
  }, [])

  // Escape closes; focus moves into the panel and back when it closes.
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null
    dialog.current?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        onClose()
      }
    }
    window.addEventListener('keydown', onKey, true)
    return () => {
      window.removeEventListener('keydown', onKey, true)
      before?.focus?.()
    }
  }, [onClose])

  const content = (app?: string) => current && { file: current.file, text: picked.text, url: shareUrl(app) }

  const onPlatform = async (p: Platform) => {
    const c = content(p.id)
    if (!c) return
    if (canShareFiles) setNote(p.hint.phone)
    const outcome = await shareTo(p, c)
    if (outcome === 'opened-app') setNote(p.hint.app ?? p.hint.computer)
    else if (outcome === 'saved' || outcome === 'opened-web') setNote(p.hint.computer)
    else if (outcome === 'cancelled') setNote(null)
  }

  const onMore = async () => {
    const c = content('more')
    if (c && (await shareAnywhere(c)) === 'saved') setNote('Image saved.')
  }

  const onSave = () => {
    if (!current) return
    download(current.file, current.file.name)
    setNote('Image saved.')
  }

  const onCopy = async () => {
    setNote((await copyText(`${picked.text} ${shareUrl()}`)) ? 'Caption copied.' : 'Couldn’t reach the clipboard.')
  }

  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center sm:items-center sm:p-6">
      <motion.div
        aria-hidden
        className="absolute inset-0 bg-black/60"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.2 }}
        onClick={onClose}
      />
      <motion.div
        ref={dialog}
        role="dialog"
        aria-modal="true"
        aria-label="Share"
        tabIndex={-1}
        initial={{ y: 40, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 40, opacity: 0 }}
        transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
        className="relative max-h-[92dvh] w-full overflow-y-auto rounded-t-[1.75rem] border border-white/10 bg-ink-2 px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-4 text-paper shadow-[0_-20px_80px_-20px_rgb(0_0_0/0.8)] outline-none sm:max-w-3xl sm:rounded-[1.75rem] sm:p-7"
      >
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-white/20 sm:hidden" aria-hidden />
        <div className="flex items-center justify-between">
          <h2 className="font-display text-2xl font-semibold tracking-tight">
            Share <span className="font-script font-normal text-gradient">it</span>
          </h2>
          <button type="button" onClick={onClose} aria-label="Close" className="grid size-9 place-items-center rounded-full transition hover:bg-white/10">
            <svg viewBox="0 0 24 24" className="size-5" aria-hidden>
              <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
            </svg>
          </button>
        </div>

        {options.length > 1 && (
          <div className="-mx-5 mt-3 flex gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0 [&::-webkit-scrollbar]:hidden" role="tablist" aria-label="Card">
            {options.map((o) => (
              <button
                key={o.id}
                type="button"
                role="tab"
                aria-selected={o.id === picked.id}
                onClick={() => {
                  setPickedId(o.id)
                  setNote(null)
                }}
                className={`shrink-0 rounded-full px-3.5 py-1.5 font-display text-sm font-semibold transition ${
                  o.id === picked.id ? 'bg-signature text-ink' : 'border border-white/15 bg-white/5 text-mute hover:text-paper'
                }`}
              >
                {o.title}
              </button>
            ))}
          </div>
        )}

        <div className="mt-4 flex flex-col gap-5 sm:flex-row sm:gap-7">
          <div className="mx-auto aspect-[9/16] h-[34dvh] shrink-0 overflow-hidden rounded-2xl border border-white/10 bg-white/5 sm:h-[26rem]">
            {current ? (
              <img src={current.url} alt={`${picked.title} card`} className="size-full object-cover" />
            ) : failed === key ? (
              <p className="grid size-full place-items-center p-4 text-center text-sm text-mute">Couldn’t draw this card.</p>
            ) : (
              <div className="size-full animate-pulse bg-white/5" aria-label="Drawing card…" />
            )}
          </div>

          <div className="min-w-0 flex-1">
            <p className="eyebrow">pick your colors</p>
            <div role="radiogroup" aria-label="Card colors" className="-mx-1 mb-5 mt-2 flex flex-wrap gap-2 px-1">
              {CARD_STYLES.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  role="radio"
                  aria-checked={style === s.id}
                  aria-label={s.name}
                  title={s.name}
                  onClick={() => {
                    setStyle(s.id)
                    setNote(null)
                  }}
                  className={`size-9 rounded-full border-2 transition hover:scale-110 ${style === s.id ? 'scale-110 border-paper shadow-[0_0_0_3px_rgb(255_255_255/0.15)]' : 'border-white/20'}`}
                  style={{ background: s.swatch }}
                />
              ))}
            </div>
            <ul className="grid grid-cols-4 gap-x-2 gap-y-4">
              {PLATFORMS.map((p) => (
                <li key={p.id}>
                  <button
                    type="button"
                    disabled={!current}
                    onClick={() => onPlatform(p)}
                    className="group flex w-full flex-col items-center gap-1.5 disabled:opacity-40"
                  >
                    <BrandIcon platform={p} />
                    <span className="text-center text-[0.72rem] leading-tight text-paper/85">{p.name}</span>
                  </button>
                </li>
              ))}
            </ul>

            <div className="mt-5 grid grid-cols-3 gap-2">
              {canShareFiles && <Action disabled={!current} onClick={onMore} label="More" icon="M6 12h.01M12 12h.01M18 12h.01" />}
              <Action disabled={!current} onClick={onSave} label="Save" icon="M12 4v11m0 0l-4.5-4.5M12 15l4.5-4.5M5 19h14" />
              <Action onClick={onCopy} label="Caption" icon="M9 9h10v10H9zM5 15V5h10" />
            </div>

            <p className="mt-4 min-h-[2.5rem] text-sm text-mute" aria-live="polite">
              {note ?? (canShareFiles ? 'Tap an app: your share menu opens with the image ready.' : 'Tap an app: the image is saved and the app opens.')}
            </p>
            <p className="mt-1 line-clamp-2 text-xs text-mute/70">“{picked.text}”</p>
          </div>
        </div>
      </motion.div>
    </div>
  )
}

function BrandIcon({ platform }: { platform: Platform }) {
  const bg =
    platform.id === 'instagram'
      ? 'bg-[radial-gradient(circle_at_30%_107%,#fdf497_0%,#fd5949_45%,#d6249f_60%,#285AEB_90%)]'
      : platform.icon.hex === '000000'
        ? 'bg-black ring-1 ring-white/20'
        : ''
  const light = platform.id === 'snapchat'
  return (
    <span
      className={`grid size-14 place-items-center rounded-2xl shadow-lg transition group-hover:-translate-y-0.5 group-active:scale-95 ${bg}`}
      style={bg ? undefined : { backgroundColor: `#${platform.icon.hex}` }}
    >
      <svg viewBox="0 0 24 24" className="size-7" aria-hidden>
        <path d={platform.icon.path} fill={light ? '#000' : '#fff'} />
      </svg>
    </span>
  )
}

function Action({ label, icon, onClick, disabled }: { label: string; icon: string; onClick: () => void; disabled?: boolean }) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className="flex items-center justify-center gap-1.5 whitespace-nowrap rounded-full border border-white/15 bg-white/5 px-2 py-2.5 font-display text-xs font-semibold transition hover:border-white/40 hover:bg-white/10 disabled:opacity-40"
    >
      <svg viewBox="0 0 24 24" className="size-4 shrink-0" aria-hidden>
        <path d={icon} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" fill="none" />
      </svg>
      {label}
    </button>
  )
}
