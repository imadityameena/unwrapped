const POINTS = [
  {
    title: 'Your files stay on your device',
    body: 'Your Spotify and YouTube exports are opened and analysed inside this browser tab. They are never uploaded to a server, and we never store or log them.',
  },
  {
    title: 'What leaves your device',
    body: 'To estimate how long you watched, we look up video lengths with the YouTube Data API. Only the video IDs are sent for this. Nothing else about you is sent.',
  },
  {
    title: 'Quick Mode screenshots',
    body: 'Screenshots are read on your device with Tesseract, an open-source text reader. The first time, your browser downloads the reader (about 5 MB) from the jsDelivr CDN. Your screenshots are never uploaded or saved, and you can check and edit everything it reads.',
  },
  {
    title: 'Saved only in your browser',
    body: 'Your results can be saved in your browser so you can come back without uploading again. You can delete them at any time.',
  },
  {
    title: 'No accounts, no tracking',
    body: 'There is no sign-in. Our analytics are privacy-friendly: they count page visits without cookies or personal data.',
  },
  {
    title: 'Not affiliated',
    body: 'Unwrapped works with your Spotify and YouTube data but is not affiliated with, endorsed by, or connected to Spotify or Google.',
  },
]

export default function Privacy() {
  return (
    <div className="mx-auto max-w-3xl px-5 pb-16 pt-6 sm:px-8">
      <h1 className="font-display text-5xl font-semibold tracking-tight sm:text-6xl">Privacy, <span className="font-script font-normal tracking-normal text-gradient">plainly</span></h1>
      <div className="mt-10 space-y-4">
        {POINTS.map((p) => (
          <section key={p.title} className="glass rounded-card p-6">
            <h2 className="font-display text-xl font-semibold">{p.title}</h2>
            <p className="mt-2 text-mute">{p.body}</p>
          </section>
        ))}
      </div>
    </div>
  )
}
