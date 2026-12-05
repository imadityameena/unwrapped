/// <reference lib="webworker" />
import JSZip from 'jszip'
import type { SourceKind } from '../lib/detect/detectFiles'
import { cleanListens, cleanWatches, summarizeYears } from '../lib/data/clean'
import type { CleaningReport, Dataset, Listen, Watch } from '../lib/data/types'
import { enrichVideos } from '../lib/enrich/youtube'
import {
  parseSpotifyAccountMusic,
  parseSpotifyAccountPodcast,
  parseSpotifyExtended,
  type ParseResult,
} from '../lib/parse/spotify'
import { parseYoutubeHistory } from '../lib/parse/youtube'
import { saveDataset } from '../lib/storage/db'
import type { PipelineFile, PipelineMessage, PipelineRequest } from '../lib/pipeline/messages'

declare const self: DedicatedWorkerGlobalScope

const post = (msg: PipelineMessage) => self.postMessage(msg)

function parseJson(text: string): unknown {
  return JSON.parse(text.charCodeAt(0) === 0xfeff ? text.slice(1) : text)
}

/** Reads every file's text, opening each zip only once. */
async function* readAll(files: PipelineFile[]): AsyncGenerator<{ file: PipelineFile; text: string }> {
  const zips = new Map<File, JSZip>()
  for (const file of files) {
    if (!file.inZip) {
      yield { file, text: await file.container.text() }
      continue
    }
    let zip = zips.get(file.container)
    if (!zip) zips.set(file.container, (zip = await JSZip.loadAsync(file.container)))
    const entry = zip.file(file.path)
    if (!entry) throw new Error(`“${file.name}” disappeared from the zip.`)
    yield { file, text: await entry.async('string') }
  }
}

const SPOTIFY_PARSERS: Partial<Record<SourceKind, (d: unknown) => ParseResult<Listen>>> = {
  'spotify-extended': parseSpotifyExtended,
  'spotify-account-music': parseSpotifyAccountMusic,
  'spotify-account-podcast': parseSpotifyAccountPodcast,
}

async function run({ files, apiKey }: PipelineRequest): Promise<Dataset> {
  const report: CleaningReport = {
    spotify: { raw: 0, kept: 0, noMetadata: 0, zeroPlay: 0, duplicates: 0, overlap: 0 },
    youtube: { raw: 0, kept: 0, ads: 0, removed: 0, duplicates: 0, other: 0 },
  }
  const listens: Listen[] = []
  const watches: Watch[] = []

  // Only formats we can parse. Wrapped files and HTML watch history are skipped.
  const usable = files.filter((f) => f.kind in SPOTIFY_PARSERS || f.kind === 'youtube-history-json')

  // 1. Read + parse
  let i = 0
  for await (const { file, text } of readAll(usable)) {
    post({ type: 'progress', step: 'read', detail: `Reading ${file.name}`, done: i++, total: usable.length })
    let data: unknown
    try {
      data = parseJson(text)
    } catch {
      throw new Error(`“${file.name}” isn't valid JSON. Try downloading your export again.`)
    }

    const spotifyParser = SPOTIFY_PARSERS[file.kind]
    if (spotifyParser) {
      const r = spotifyParser(data)
      for (const l of r.items) listens.push(l)
      report.spotify.raw += r.raw
      report.spotify.noMetadata += r.noMetadata
      report.spotify.zeroPlay += r.zeroPlay
    } else {
      const r = parseYoutubeHistory(data)
      for (const w of r.items) watches.push(w)
      report.youtube.raw += r.raw
      report.youtube.ads += r.ads
      report.youtube.removed += r.removed
      report.youtube.other += r.other
    }
  }
  post({ type: 'progress', step: 'read', detail: 'Files read', done: usable.length, total: usable.length })

  // 2. Clean
  post({ type: 'progress', step: 'clean', detail: 'Cleaning up duplicates' })
  const l = cleanListens(listens)
  const w = cleanWatches(watches)
  report.spotify.duplicates = l.duplicates
  report.spotify.overlap = l.overlap
  report.spotify.kept = l.items.length
  report.youtube.duplicates = w.duplicates
  report.youtube.kept = w.items.length

  // 3. Enrich
  post({ type: 'progress', step: 'enrich', detail: 'Looking up video lengths' })
  const { videos, status } = await enrichVideos(w.items, apiKey, (done, total) =>
    post({ type: 'progress', step: 'enrich', detail: 'Looking up video lengths', done, total }),
  )

  const dataset: Dataset = {
    version: 1,
    createdAt: Date.now(),
    listens: l.items,
    watches: w.items,
    videos,
    years: summarizeYears(l.items, w.items),
    report,
    enrichment: status,
  }

  // 4. Save
  post({ type: 'progress', step: 'save', detail: 'Saving in your browser' })
  try {
    await saveDataset(dataset)
  } catch {
    // Private browsing or full storage: the recap still works for this visit.
    post({ type: 'progress', step: 'save', detail: "Couldn't save in this browser; it will work for this visit" })
  }
  return dataset
}

self.onmessage = async (e: MessageEvent<PipelineRequest>) => {
  try {
    const dataset = await run(e.data)
    post({ type: 'done', dataset })
  } catch (err) {
    post({ type: 'error', message: err instanceof Error ? err.message : 'Something went wrong reading your files.' })
  }
}
