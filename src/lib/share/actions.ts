/** Saving and sharing card images. */

/** Whether this browser can hand image files to the system share sheet (most phones). */
export const canShareFiles = (() => {
  try {
    return typeof navigator.canShare === 'function' && navigator.canShare({ files: [new File([''], 'x.jpg', { type: 'image/jpeg' })] })
  } catch {
    return false
  }
})()

export function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}

export async function share(files: File[]) {
  try {
    await navigator.share({ files, title: 'My year, unwrapped' })
  } catch (e) {
    // Closing the share sheet is not an error. Anything else: fall back to saving.
    if ((e as Error).name !== 'AbortError') files.forEach((f) => download(f, f.name))
  }
}
