import { create } from 'zustand'
import { detectFiles, type DetectedFile, type Platform } from '../lib/detect/detectFiles'

export type Tone = 'error' | 'warn' | 'info'
export interface Notice {
  tone: Tone
  text: string
}

export type PlatformStatus = 'empty' | 'scanning' | 'ready' | 'wrong-format'

interface UploadState {
  files: DetectedFile[]
  scanning: Record<Platform, boolean>
  notices: Record<Platform, Notice[]>
  addUploads: (zone: Platform, uploads: File[]) => Promise<void>
  removeContainer: (container: File) => void
  clear: () => void
}

const OTHER: Record<Platform, Platform> = { spotify: 'youtube', youtube: 'spotify' }
const NAME: Record<Platform, string> = { spotify: 'Spotify', youtube: 'YouTube' }

const sameUpload = (a: File, b: File) =>
  a.name === b.name && a.size === b.size && a.lastModified === b.lastModified

export const useUploadStore = create<UploadState>((set, get) => ({
  files: [],
  scanning: { spotify: false, youtube: false },
  notices: { spotify: [], youtube: [] },

  async addUploads(zone, uploads) {
    const existing = get().files
    const fresh = uploads.filter((u) => !existing.some((f) => sameUpload(f.container, u)))
    if (fresh.length === 0) return

    set((s) => ({ scanning: { ...s.scanning, [zone]: true }, notices: { ...s.notices, [zone]: [] } }))

    const result = await detectFiles(fresh)
    const notices: Notice[] = result.warnings.map((text) => ({ tone: 'warn', text }))

    const strayCount = result.files.filter((f) => f.platform !== zone).length
    if (strayCount > 0) {
      const other = OTHER[zone]
      notices.push({ tone: 'info', text: `That export had ${NAME[other]} history in it, so we added it to ${NAME[other]}.` })
    }

    set((s) => {
      const known = new Set(s.files.map((f) => `${f.kind}|${f.path}`))
      const added = result.files.filter((f) => !known.has(`${f.kind}|${f.path}`))
      return {
        files: [...s.files, ...added],
        scanning: { ...s.scanning, [zone]: false },
        notices: { ...s.notices, [zone]: notices },
      }
    })
  },

  removeContainer(container) {
    set((s) => ({
      files: s.files.filter((f) => f.container !== container),
      notices: { spotify: [], youtube: [] },
    }))
  },

  clear() {
    set({ files: [], notices: { spotify: [], youtube: [] } })
  },
}))

export function statusOf(files: DetectedFile[], platform: Platform, scanning: boolean): PlatformStatus {
  if (scanning) return 'scanning'
  const mine = files.filter((f) => f.platform === platform)
  if (mine.length === 0) return 'empty'
  if (platform === 'youtube' && !mine.some((f) => f.kind === 'youtube-history-json')) return 'wrong-format'
  return 'ready'
}
