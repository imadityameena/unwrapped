import type { SourceKind } from '../detect/detectFiles'
import type { Dataset } from '../data/types'

/** What the main thread sends the pipeline worker. */
export interface PipelineFile {
  kind: SourceKind
  name: string
  path: string
  container: File
  inZip: boolean
}

export interface PipelineRequest {
  files: PipelineFile[]
  apiKey?: string
}

export type PipelineStep = 'read' | 'clean' | 'enrich' | 'save'

export type PipelineMessage =
  | { type: 'progress'; step: PipelineStep; detail: string; done?: number; total?: number }
  | { type: 'done'; dataset: Dataset }
  | { type: 'error'; message: string }
