import { useRef, useState, type DragEvent, type ReactNode } from 'react'
import { motion } from 'motion/react'
import { KIND_LABEL, type DetectedFile, type Platform } from '../../lib/detect/detectFiles'
import type { Notice, PlatformStatus } from '../../store/uploadStore'

interface Props {
  platform: Platform
  title: string
  hint: ReactNode
  status: PlatformStatus
  files: DetectedFile[]
  notices: Notice[]
  onFiles: (files: File[]) => void
  onRemove: (container: File) => void
}

const ACCENT: Record<Platform, { ring: string; text: string; glow: string }> = {
  spotify: { ring: 'border-music', text: 'text-music', glow: 'from-music/30 via-sky/10' },
  youtube: { ring: 'border-video', text: 'text-video', glow: 'from-rose/30 via-peach/10' },
}

const STATUS_LABEL: Record<PlatformStatus, string> = {
  empty: 'Waiting for file',
  scanning: 'Looking inside…',
  ready: 'Ready',
  'wrong-format': 'Needs JSON format',
}

const NOTICE_STYLE = {
  error: 'border-video/50 bg-video/10 text-video',
  warn: 'border-sun/40 bg-sun/10 text-sun',
  info: 'border-line bg-ink-3 text-mute',
}

export function Dropzone({ platform, title, hint, status, files, notices, onFiles, onRemove }: Props) {
  const input = useRef<HTMLInputElement>(null)
  const [over, setOver] = useState(false)
  const accent = ACCENT[platform]

  const handleDrop = (e: DragEvent) => {
    e.preventDefault()
    setOver(false)
    const list = Array.from(e.dataTransfer.files)
    if (list.length) onFiles(list)
  }

  // Group detected files by the upload they came from
  const containers = [...new Set(files.map((f) => f.container))]

  return (
    <section className="flex flex-col gap-3">
      <div
        role="button"
        tabIndex={0}
        aria-label={`Upload your ${title} export`}
        onClick={() => input.current?.click()}
        onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), input.current?.click())}
        onDragOver={(e) => (e.preventDefault(), setOver(true))}
        onDragLeave={() => setOver(false)}
        onDrop={handleDrop}
        className={`relative cursor-pointer overflow-hidden rounded-card border-2 border-dashed p-6 transition sm:p-8 ${
          over || status === 'ready' ? accent.ring : 'border-white/15 hover:border-white/40'
        } bg-white/[0.03] backdrop-blur-xl ${over ? 'scale-[1.01]' : ''}`}
      >
        <div className={`pointer-events-none absolute inset-0 bg-gradient-to-br ${accent.glow} to-transparent opacity-60`} />
        <div className="relative flex items-start justify-between gap-4">
          <div>
            <h2 className={`font-script text-5xl font-normal ${platform === 'spotify' ? 'text-gradient-music' : 'text-gradient-video'}`}>{title}</h2>
            <p className="mt-2 max-w-sm text-sm text-mute">{hint}</p>
          </div>
          <span
            className={`shrink-0 rounded-full border px-3 py-1 text-xs font-medium ${
              status === 'ready'
                ? `${accent.ring} ${accent.text}`
                : status === 'wrong-format'
                  ? 'border-video text-video'
                  : 'border-line text-mute'
            }`}
          >
            {status === 'scanning' ? (
              <motion.span animate={{ opacity: [0.4, 1, 0.4] }} transition={{ repeat: Infinity, duration: 1.2 }}>
                {STATUS_LABEL[status]}
              </motion.span>
            ) : (
              STATUS_LABEL[status]
            )}
          </span>
        </div>
        <p className="relative mt-8 font-display text-lg">
          {over ? 'Drop it.' : 'Drop your file here, or tap to choose'}
        </p>
        <p className="relative mt-1 text-xs text-mute">Add the file just as you downloaded it, no need to unzip.</p>
        <input
          ref={input}
          type="file"
          multiple
          accept=".zip,.json,.html,application/zip,application/json"
          className="hidden"
          onChange={(e) => {
            const list = Array.from(e.target.files ?? [])
            if (list.length) onFiles(list)
            e.target.value = ''
          }}
        />
      </div>

      {status === 'wrong-format' && (
        <p className={`rounded-2xl border px-4 py-3 text-sm ${NOTICE_STYLE.error}`}>
          This export has your history as <b>HTML</b>, but we need <b>JSON</b>. In Google Takeout, click
          “Multiple formats” and change History from HTML to JSON, then export again. It only takes a few minutes.
        </p>
      )}

      {notices.map((n, i) => (
        <p key={i} className={`rounded-2xl border px-4 py-3 text-sm ${NOTICE_STYLE[n.tone]}`}>
          {n.text}
        </p>
      ))}

      {containers.map((c) => (
        <div key={`${c.name}-${c.lastModified}`} className="glass rounded-2xl px-4 py-3">
          <div className="flex items-center justify-between gap-3">
            <p className="truncate text-sm font-medium">{c.name}</p>
            <button onClick={() => onRemove(c)} className="text-xs text-mute underline-offset-2 hover:text-paper hover:underline">
              Remove
            </button>
          </div>
          <ul className="mt-2 space-y-1">
            {files
              .filter((f) => f.container === c)
              .map((f) => (
                <li key={f.path} className="flex items-center gap-2 text-xs text-mute">
                  <span className={f.kind === 'youtube-history-html' ? 'text-video' : accent.text}>
                    {f.kind === 'youtube-history-html' ? '✕' : '✓'}
                  </span>
                  <span className="truncate">{f.name}</span>
                  <span className="ml-auto shrink-0 opacity-70">{KIND_LABEL[f.kind]}</span>
                </li>
              ))}
          </ul>
        </div>
      ))}
    </section>
  )
}
