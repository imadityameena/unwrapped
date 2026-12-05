import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { LinkButton } from '../components/ui/Button'
import { FEEDBACK_URL } from '../lib/links'

const A = ({ to, children }: { to: string; children: ReactNode }) => (
  <Link to={to} className="text-paper underline decoration-lilac underline-offset-4">
    {children}
  </Link>
)

const QUESTIONS: { q: string; a: ReactNode }[] = [
  {
    q: 'Why upload files instead of logging in?',
    a: (
      <>
        Spotify and YouTube don't let other apps see your whole year: Spotify only shares your top picks and last 50 plays, and YouTube shares none of your
        history. The files you download from them have everything, and you stay in control of them.
      </>
    ),
  },
  {
    q: 'Is my data really private?',
    a: (
      <>
        Yes. Your files stay on your phone or computer and are never sent to us. The only thing ever looked up is how long your YouTube videos are, using just
        the videos' codes, nothing about you. <A to="/privacy">Read the details</A>.
      </>
    ),
  },
  {
    q: 'Which files do I need?',
    a: (
      <>
        For Spotify, the <b>my_spotify_data.zip</b> from Account privacy (Extended streaming history gives the best results). For YouTube, the <b>Google Takeout</b>{' '}
        zip with your watch history in JSON format. Add the files just as you downloaded them. <A to="/guide">Step-by-step guide</A>.
      </>
    ),
  },
  {
    q: 'My export hasn’t arrived yet. Can I still use this?',
    a: (
      <>
        Spotify's extended history can take up to 30 days. Meanwhile, <A to="/quick">Quick Mode</A> makes a lighter recap from your Spotify Wrapped or YouTube Music
        Recap screenshots in about a minute.
      </>
    ),
  },
  {
    q: 'It says my YouTube history “needs JSON format”.',
    a: (
      <>
        Google Takeout exports history as HTML by default. Make a new export and, under <b>Multiple formats</b>, change History from HTML to <b>JSON</b>. It usually
        takes under an hour.
      </>
    ),
  },
  {
    q: 'My YouTube export is almost empty.',
    a: <>Watch history was probably paused on your Google account. Takeout can only export what YouTube saved, so there's nothing to recover for that period.</>,
  },
  {
    q: 'Why are my YouTube watch times “estimated”?',
    a: (
      <>
        Takeout records when you opened each video, not how long you watched. We count the time until your next video, capped at the video's length when we know it
        (otherwise about 6 minutes). It's a good estimate, not an exact figure.
      </>
    ),
  },
  {
    q: 'Why don’t my numbers match Spotify Wrapped?',
    a: (
      <>
        Wrapped stops counting weeks before the year ends, and Spotify doesn't publish its exact rules. We count every play in your export for the whole year. Plays
        under 30 seconds count toward minutes but not toward play counts, which matches Spotify's own definition of a stream.
      </>
    ),
  },
  {
    q: 'My peak listening hour looks wrong.',
    a: <>Times are shown in your device's current time zone. If you spent part of the year somewhere else, those hours will be shifted.</>,
  },
  {
    q: 'Why do I only see one year?',
    a: (
      <>
        Spotify's basic Account data only covers the last year. Request <b>Extended streaming history</b> too to get every year since you joined.
      </>
    ),
  },
  {
    q: 'Quick Mode read my screenshot wrong.',
    a: (
      <>
        Reading screenshots isn't perfect, especially with fancy fonts. Everything it reads is shown in a form you can edit before the recap plays. Full-screen,
        uncropped screenshots read best.
      </>
    ),
  },
  {
    q: 'Does it work on my phone?',
    a: <>Yes. Very large exports (many years of history) process faster on a computer, but everything works on mobile, and sharing cards is easiest from your phone.</>,
  },
  {
    q: 'How do I delete my data?',
    a: (
      <>
        Use <b>Delete my data</b> on your recap or the <A to="/privacy">privacy page</A>. Clearing this site's data in your browser settings also removes everything.
      </>
    ),
  },
  {
    q: 'Is it free? Who made it?',
    a: (
      <>
        It's free, and not affiliated with Spotify or Google. Found a bug or want a new insight?{' '}
        <a href={FEEDBACK_URL} target="_blank" rel="noreferrer" className="text-paper underline decoration-lilac underline-offset-4">
          Tell us on GitHub ↗
        </a>
        .
      </>
    ),
  },
]

export default function Faq() {
  return (
    <div className="mx-auto max-w-3xl px-5 pb-16 pt-6 sm:px-8">
      <h1 className="font-display text-5xl font-semibold tracking-tight sm:text-6xl">
        Questions, <span className="font-script font-normal tracking-normal text-gradient">answered</span>
      </h1>
      <div className="mt-10 space-y-3">
        {QUESTIONS.map(({ q, a }) => (
          <details key={q} className="glass group rounded-2xl px-6 py-4 open:pb-5">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-display text-lg font-semibold [&::-webkit-details-marker]:hidden">
              {q}
              <span aria-hidden className="shrink-0 text-2xl leading-none text-lilac transition group-open:rotate-45">
                +
              </span>
            </summary>
            <p className="mt-3 text-mute">{a}</p>
          </details>
        ))}
      </div>
      <div className="mt-10 flex flex-wrap gap-3">
        <LinkButton to="/upload">Get started</LinkButton>
        <LinkButton variant="ghost" to="/guide">
          How to get your data
        </LinkButton>
      </div>
    </div>
  )
}
