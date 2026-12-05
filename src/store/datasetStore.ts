import { create } from 'zustand'
import type { DetectedFile } from '../lib/detect/detectFiles'
import type { Dataset } from '../lib/data/types'
import type { PipelineMessage, PipelineRequest, PipelineStep } from '../lib/pipeline/messages'
import { makeDemoDataset } from '../lib/demo/demoDataset'
import { deleteAllData, loadDataset } from '../lib/storage/db'

export type DatasetStatus = 'idle' | 'loading' | 'processing' | 'done' | 'error'

export interface Progress {
  step: PipelineStep
  detail: string
  done?: number
  total?: number
}

interface DatasetState {
  status: DatasetStatus
  dataset: Dataset | null
  progress: Progress | null
  error: string | null
  /** The upload the current dataset (or running job) was built from. */
  processedFrom: DetectedFile[] | null
  /** Loads a dataset saved on a previous visit, if any. */
  restore: () => Promise<void>
  process: (files: DetectedFile[]) => Promise<void>
  /** Shows the made-up sample year. Not saved: a reload brings back real data, if any. */
  loadDemo: () => void
  forget: () => Promise<void>
}

let worker: Worker | null = null
let restored = false

export const useDatasetStore = create<DatasetState>((set, get) => ({
  // Starts as 'loading' so pages wait for restore() instead of assuming no data.
  status: 'loading',
  dataset: null,
  progress: null,
  error: null,
  processedFrom: null,

  async restore() {
    if (restored) return
    restored = true
    try {
      const dataset = await loadDataset()
      // Don't clobber a run that started while we were loading.
      if (get().status === 'loading') set({ status: dataset ? 'done' : 'idle', dataset })
    } catch {
      if (get().status === 'loading') set({ status: 'idle' })
    }
  },

  process(files) {
    worker?.terminate()
    worker = new Worker(new URL('../workers/pipeline.worker.ts', import.meta.url), { type: 'module' })
    set({ status: 'processing', progress: null, error: null, processedFrom: files })

    const request: PipelineRequest = {
      files: files.map(({ kind, name, path, container, inZip }) => ({ kind, name, path, container, inZip })),
      apiKey: import.meta.env.VITE_YOUTUBE_API_KEY || undefined,
    }

    return new Promise<void>((resolve) => {
      const w = worker!
      const finish = () => {
        w.terminate()
        if (worker === w) worker = null
        resolve()
      }
      w.onmessage = (e: MessageEvent<PipelineMessage>) => {
        const msg = e.data
        if (msg.type === 'progress') set({ progress: msg })
        else if (msg.type === 'done') {
          set({ status: 'done', dataset: msg.dataset, progress: null })
          finish()
        } else {
          set({ status: 'error', error: msg.message, progress: null, processedFrom: null })
          finish()
        }
      }
      w.onerror = () => {
        set({ status: 'error', error: 'Something went wrong reading your files.', progress: null, processedFrom: null })
        finish()
      }
      w.postMessage(request)
    })
  },

  loadDemo() {
    worker?.terminate()
    worker = null
    set({ status: 'done', dataset: makeDemoDataset(), progress: null, error: null, processedFrom: null })
  },

  async forget() {
    worker?.terminate()
    worker = null
    await deleteAllData()
    set({ status: 'idle', dataset: null, progress: null, error: null, processedFrom: null })
  },
}))
