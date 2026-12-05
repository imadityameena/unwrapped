import JSZip from 'jszip'

/**
 * Finds the history files inside uploaded exports.
 *
 * Files are matched by *filename pattern*, never by folder path: folder names
 * change between export versions and are translated in non-English exports.
 */

export type Platform = 'spotify' | 'youtube'

export type SourceKind =
  | 'spotify-extended' // Streaming_History_Audio_*.json (extended streaming history)
  | 'spotify-account-music' // StreamingHistory_music_*.json (account data)
  | 'spotify-account-podcast' // StreamingHistory_podcast_*.json (account data)
  | 'spotify-wrapped' // Wrapped*.json
  | 'youtube-history-json' // watch-history.json
  | 'youtube-history-html' // watch-history.html (wrong Takeout format)

export interface DetectedFile {
  kind: SourceKind
  platform: Platform
  /** File name without folders. */
  name: string
  /** Path inside the zip, or the file name for loose uploads. */
  path: string
  /** The uploaded file this came from (a zip or a loose JSON file). */
  container: File
  inZip: boolean
}

export interface DetectionResult {
  files: DetectedFile[]
  warnings: string[]
}

const PATTERNS: { kind: SourceKind; test: RegExp }[] = [
  { kind: 'spotify-extended', test: /^streaming_history_audio.*\.json$/i },
  { kind: 'spotify-account-music', test: /^streaminghistory_music.*\.json$/i },
  // Older account-data exports used StreamingHistory0.json, StreamingHistory1.json, …
  { kind: 'spotify-account-music', test: /^streaminghistory\d+\.json$/i },
  { kind: 'spotify-account-podcast', test: /^streaminghistory_podcast.*\.json$/i },
  { kind: 'spotify-wrapped', test: /wrapped.*\.json$/i },
  { kind: 'youtube-history-json', test: /^watch-history\.json$/i },
  { kind: 'youtube-history-html', test: /^watch-history\.html?$/i },
]

export function platformOf(kind: SourceKind): Platform {
  return kind.startsWith('spotify') ? 'spotify' : 'youtube'
}

export function classifyName(name: string): SourceKind | null {
  for (const p of PATTERNS) if (p.test.test(name)) return p.kind
  return null
}

const basename = (path: string) => path.split('/').pop() ?? path

const isJunk = (path: string) =>
  path.startsWith('__MACOSX/') || basename(path).startsWith('._') || basename(path) === '.DS_Store'

async function isZip(file: File): Promise<boolean> {
  if (/\.zip$/i.test(file.name)) return true
  const head = new Uint8Array(await file.slice(0, 4).arrayBuffer())
  return head[0] === 0x50 && head[1] === 0x4b && head[2] === 0x03 && head[3] === 0x04 // "PK\x03\x04"
}

/**
 * Fallback for translated Takeout exports, where watch-history.json may have a
 * localized name. A watch-history entry links to youtube.com/watch?v=… and
 * search history links to /results, so the first few KB tell them apart.
 */
function looksLikeWatchHistory(sample: string): boolean {
  const trimmed = sample.trimStart()
  return trimmed.startsWith('[') && /"titleUrl"\s*:\s*"https:\/\/(www|music)\.youtube\.com\/watch\?v=/.test(sample)
}

async function scanZip(file: File, out: DetectionResult): Promise<void> {
  let zip: JSZip
  try {
    zip = await JSZip.loadAsync(file)
  } catch {
    out.warnings.push(`“${file.name}” couldn't be opened as a zip. Try downloading it again.`)
    return
  }

  const unmatchedYoutubeJson: JSZip.JSZipObject[] = []
  let foundYoutube = false

  zip.forEach((path, entry) => {
    if (entry.dir || isJunk(path)) return
    const name = basename(path)
    const kind = classifyName(name)
    if (kind) {
      out.files.push({ kind, platform: platformOf(kind), name, path, container: file, inZip: true })
      if (kind.startsWith('youtube')) foundYoutube = true
    } else if (/youtube/i.test(path) && /\.json$/i.test(name)) {
      unmatchedYoutubeJson.push(entry)
    }
  })

  if (!foundYoutube) {
    for (const entry of unmatchedYoutubeJson) {
      const text = await entry.async('string')
      if (looksLikeWatchHistory(text.slice(0, 4096))) {
        out.files.push({
          kind: 'youtube-history-json',
          platform: 'youtube',
          name: basename(entry.name),
          path: entry.name,
          container: file,
          inZip: true,
        })
        break
      }
    }
  }
}

async function scanLoose(file: File, out: DetectionResult): Promise<void> {
  let kind = classifyName(file.name)
  if (!kind && /\.json$/i.test(file.name)) {
    const sample = await file.slice(0, 4096).text()
    if (looksLikeWatchHistory(sample)) kind = 'youtube-history-json'
  }
  if (kind) {
    out.files.push({ kind, platform: platformOf(kind), name: file.name, path: file.name, container: file, inZip: false })
  }
}

/** Scans uploaded zips and/or loose files and returns every history file found. */
export async function detectFiles(uploads: File[]): Promise<DetectionResult> {
  const out: DetectionResult = { files: [], warnings: [] }
  for (const file of uploads) {
    const before = out.files.length
    const warningsBefore = out.warnings.length
    if (await isZip(file)) await scanZip(file, out)
    else await scanLoose(file, out)
    if (out.files.length === before && out.warnings.length === warningsBefore) {
      out.warnings.push(`We couldn't find any listening or watch history in “${file.name}”.`)
    }
  }
  return out
}

export const KIND_LABEL: Record<SourceKind, string> = {
  'spotify-extended': 'Extended streaming history',
  'spotify-account-music': 'Account data · music history',
  'spotify-account-podcast': 'Account data · podcast history',
  'spotify-wrapped': 'Wrapped data file',
  'youtube-history-json': 'Watch history (JSON)',
  'youtube-history-html': 'Watch history (HTML — needs JSON)',
}
