import type { Dataset, VideoInfo } from '../data/types'

/**
 * Minimal IndexedDB wrapper. Two stores:
 *  - datasets: the processed dataset under the key "current"
 *  - videos:   YouTube video lookups, kept across uploads so re-processing
 *              doesn't spend API quota on videos already looked up.
 *
 * Works in both the main thread and the worker.
 */

const DB_NAME = 'unwrapped'
const DB_VERSION = 1
const CURRENT = 'current'

let dbPromise: Promise<IDBDatabase> | null = null

function open(): Promise<IDBDatabase> {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, DB_VERSION)
      req.onupgradeneeded = () => {
        const db = req.result
        if (!db.objectStoreNames.contains('datasets')) db.createObjectStore('datasets')
        if (!db.objectStoreNames.contains('videos')) db.createObjectStore('videos', { keyPath: 'id' })
      }
      req.onsuccess = () => resolve(req.result)
      req.onerror = () => {
        dbPromise = null
        reject(req.error)
      }
    })
  }
  return dbPromise
}

function done(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
    tx.onabort = () => reject(tx.error)
  })
}

function request<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

export async function saveDataset(dataset: Dataset): Promise<void> {
  const db = await open()
  const tx = db.transaction('datasets', 'readwrite')
  tx.objectStore('datasets').put(dataset, CURRENT)
  await done(tx)
}

export async function loadDataset(): Promise<Dataset | null> {
  const db = await open()
  const result = await request(db.transaction('datasets').objectStore('datasets').get(CURRENT))
  return (result as Dataset | undefined)?.version === 1 ? (result as Dataset) : null
}

/** Deletes everything Unwrapped saved in this browser. */
export async function deleteAllData(): Promise<void> {
  const db = await open()
  const tx = db.transaction(['datasets', 'videos'], 'readwrite')
  tx.objectStore('datasets').clear()
  tx.objectStore('videos').clear()
  await done(tx)
}

export async function getVideos(ids: string[]): Promise<Map<string, VideoInfo>> {
  const db = await open()
  const store = db.transaction('videos').objectStore('videos')
  const found = new Map<string, VideoInfo>()
  await Promise.all(
    ids.map(async (id) => {
      const v = (await request(store.get(id))) as VideoInfo | undefined
      if (v) found.set(id, v)
    }),
  )
  return found
}

export async function putVideos(videos: VideoInfo[]): Promise<void> {
  if (videos.length === 0) return
  const db = await open()
  const tx = db.transaction('videos', 'readwrite')
  const store = tx.objectStore('videos')
  for (const v of videos) store.put(v)
  await done(tx)
}
