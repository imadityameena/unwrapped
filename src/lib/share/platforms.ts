import { siFacebook, siInstagram, siSnapchat, siTelegram, siThreads, siWhatsapp, siX } from 'simple-icons'
import { canShareFiles, download } from './actions'

/**
 * One-tap sharing to social apps.
 *
 * What the web allows: no site can open Instagram's or WhatsApp's story editor
 * with an image directly (that needs a native app). On phones the closest thing
 * is the system share sheet with the image attached, where the app is one tap
 * away. Apps with a web "compose" link (X, Threads, Telegram, Facebook, WhatsApp
 * chat) get the caption pre-filled there; on a computer the image is saved
 * alongside so it can be attached.
 */

export type PlatformId = 'instagram' | 'whatsapp-status' | 'snapchat' | 'facebook' | 'x' | 'threads' | 'telegram' | 'whatsapp'

export interface Platform {
  id: PlatformId
  name: string
  /** Simple Icons path (24×24) and brand color. */
  icon: { path: string; hex: string }
  /** Story apps take the image only; post apps also take a caption and link. */
  kind: 'story' | 'post'
  /** Web compose link for post apps. */
  intent?: (text: string, url: string) => string
  /** Shown after sharing, to say what happens next. */
  hint: { phone: string; computer: string }
}

const enc = encodeURIComponent

export const PLATFORMS: Platform[] = [
  {
    id: 'instagram',
    name: 'Instagram Story',
    icon: siInstagram,
    kind: 'story',
    hint: { phone: 'Pick Instagram, then “Story”.', computer: 'Image saved. Stories are posted from the Instagram app: send it to your phone.' },
  },
  {
    id: 'whatsapp-status',
    name: 'WhatsApp Status',
    icon: siWhatsapp,
    kind: 'story',
    hint: { phone: 'Pick WhatsApp, then “My status”.', computer: 'Image saved. Status is posted from the WhatsApp app: send it to your phone.' },
  },
  {
    id: 'snapchat',
    name: 'Snapchat',
    icon: siSnapchat,
    kind: 'story',
    hint: { phone: 'Pick Snapchat, then “My Story”.', computer: 'Image saved. Send it to your phone to post it on Snapchat.' },
  },
  {
    id: 'facebook',
    name: 'Facebook',
    icon: siFacebook,
    kind: 'post',
    intent: (_text, url) => `https://www.facebook.com/sharer/sharer.php?u=${enc(url)}`,
    hint: { phone: 'Pick Facebook: post it or add it to your story.', computer: 'Image saved: attach it to your post.' },
  },
  {
    id: 'x',
    name: 'X',
    icon: siX,
    kind: 'post',
    intent: (text, url) => `https://x.com/intent/post?text=${enc(text)}&url=${enc(url)}`,
    hint: { phone: 'Pick X. The caption is copied, paste it if it’s missing.', computer: 'Image saved: attach it to your post.' },
  },
  {
    id: 'threads',
    name: 'Threads',
    icon: siThreads,
    kind: 'post',
    intent: (text, url) => `https://www.threads.net/intent/post?text=${enc(`${text} ${url}`)}`,
    hint: { phone: 'Pick Threads. The caption is copied, paste it if it’s missing.', computer: 'Image saved: attach it to your post.' },
  },
  {
    id: 'telegram',
    name: 'Telegram',
    icon: siTelegram,
    kind: 'post',
    intent: (text, url) => `https://t.me/share/url?url=${enc(url)}&text=${enc(text)}`,
    hint: { phone: 'Pick Telegram, then a chat or your story.', computer: 'Image saved: attach it to your message.' },
  },
  {
    id: 'whatsapp',
    name: 'WhatsApp chat',
    icon: siWhatsapp,
    kind: 'post',
    intent: (text, url) => `https://wa.me/?text=${enc(`${text} ${url}`)}`,
    hint: { phone: 'Pick WhatsApp, then a chat.', computer: 'Image saved: attach it to your message.' },
  },
]

export interface ShareContent {
  file: File
  text: string
  url: string
}

export type ShareOutcome = 'shared' | 'cancelled' | 'saved'

/** Copies text, quietly doing nothing where the clipboard is unavailable. */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    return false
  }
}

/**
 * Shares to one app. Must be called straight from a tap: browsers only open the
 * share sheet (and new tabs) in response to one.
 */
export async function shareTo(platform: Platform, { file, text, url }: ShareContent): Promise<ShareOutcome> {
  const caption = `${text} ${url}`
  if (canShareFiles) {
    // Story apps drop the image when text comes with it, so they get the image alone.
    // Post apps get both; the caption is also copied, as some apps ignore shared text.
    if (platform.kind === 'post') void copyText(caption)
    try {
      await navigator.share(platform.kind === 'story' ? { files: [file] } : { files: [file], text: caption })
      return 'shared'
    } catch (e) {
      if ((e as Error).name === 'AbortError') return 'cancelled'
      // Share sheet failed: fall through to the computer behaviour.
    }
  }
  // Open the compose page first, while the tap still counts, then save the image to attach.
  if (platform.intent) window.open(platform.intent(text, url), '_blank', 'noopener,noreferrer')
  download(file, file.name)
  return 'saved'
}

/** The system share sheet with everything, for apps not listed. */
export async function shareAnywhere({ file, text, url }: ShareContent): Promise<ShareOutcome> {
  try {
    await navigator.share({ files: [file], text: `${text} ${url}` })
    return 'shared'
  } catch (e) {
    if ((e as Error).name === 'AbortError') return 'cancelled'
    download(file, file.name)
    return 'saved'
  }
}
