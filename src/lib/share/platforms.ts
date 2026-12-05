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
  /** Where to send people when the image can't be handed over: the app on a phone, the website on a computer. */
  app?: { ios: string; android: string; web: string }
  /** What happens next: after the share menu opens, after the image is saved and the app opened, on a computer. */
  hint: { phone: string; app?: string; computer: string }
}

const enc = encodeURIComponent

export const PLATFORMS: Platform[] = [
  {
    id: 'instagram',
    name: 'Instagram Story',
    icon: siInstagram,
    kind: 'story',
    app: {
      ios: 'instagram://story-camera',
      android: 'intent://story-camera#Intent;scheme=instagram;package=com.instagram.android;end',
      web: 'https://www.instagram.com/',
    },
    hint: {
      phone: 'Pick Instagram, then “Story”. Link copied: add a Link sticker and paste it so friends can tap through.',
      app: 'Image saved: it’s the first photo in your gallery. Link copied: add a Link sticker and paste it.',
      computer: 'Image saved and Instagram opened. Stories are posted from the phone app, so send the image to your phone.',
    },
  },
  {
    id: 'whatsapp-status',
    name: 'WhatsApp Status',
    icon: siWhatsapp,
    kind: 'story',
    app: {
      ios: 'whatsapp://',
      android: 'intent://#Intent;package=com.whatsapp;action=android.intent.action.MAIN;category=android.intent.category.LAUNCHER;end',
      web: 'https://web.whatsapp.com/',
    },
    hint: {
      phone: 'Pick WhatsApp, then “My status”. Link copied: paste it as the caption to make it tappable.',
      app: 'Image saved. In WhatsApp, open Updates → add status, pick it, and paste the copied link as the caption.',
      computer: 'Image saved and WhatsApp Web opened. Post your status from there or from your phone.',
    },
  },
  {
    id: 'snapchat',
    name: 'Snapchat',
    icon: siSnapchat,
    kind: 'story',
    app: {
      ios: 'snapchat://',
      android: 'intent://#Intent;package=com.snapchat.android;action=android.intent.action.MAIN;category=android.intent.category.LAUNCHER;end',
      web: 'https://www.snapchat.com/',
    },
    hint: {
      phone: 'Pick Snapchat, then “My Story”. Link copied: attach it with the 📎 link button.',
      app: 'Image saved. In Snapchat, pick it from Memories → Camera Roll and attach the copied link with 📎.',
      computer: 'Image saved and Snapchat opened. Stories are posted from the phone app, so send the image to your phone.',
    },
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

export type ShareOutcome = 'shared' | 'cancelled' | 'saved' | 'opened-app' | 'opened-web'

const ua = typeof navigator === 'undefined' ? '' : navigator.userAgent
const isAndroid = /Android/i.test(ua)
const isIOS = /iPhone|iPad|iPod/i.test(ua) || (/Macintosh/.test(ua) && typeof document !== 'undefined' && 'ontouchend' in document)

/** The phone's own app, or its website on a computer. Called from the tap, after the image is saved. */
function openApp(app: NonNullable<Platform['app']>): 'opened-app' | 'opened-web' {
  if (isAndroid || isIOS) {
    // A same-tab jump to the app; the page stays as it is when they come back.
    location.href = isAndroid ? app.android : app.ios
    return 'opened-app'
  }
  window.open(app.web, '_blank', 'noopener,noreferrer')
  return 'opened-web'
}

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
  // A link inside an image can't be tapped. Story apps get the link on the clipboard for a link
  // sticker or caption; post apps get the caption, in case the app ignores shared text.
  void copyText(platform.kind === 'story' ? url : caption)
  if (canShareFiles) {
    // Story apps drop the image when text comes with it, so they get the image alone.
    try {
      await navigator.share(platform.kind === 'story' ? { files: [file] } : { files: [file], text: caption })
      return 'shared'
    } catch (e) {
      if ((e as Error).name === 'AbortError') return 'cancelled'
      // Share sheet failed: fall through to the computer behaviour.
    }
  }
  // No share menu (computers, some in-app and Firefox browsers): save the image, then go to the app.
  download(file, file.name)
  if (platform.intent) {
    window.open(platform.intent(text, url), '_blank', 'noopener,noreferrer')
    return 'saved'
  }
  return platform.app ? openApp(platform.app) : 'saved'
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
