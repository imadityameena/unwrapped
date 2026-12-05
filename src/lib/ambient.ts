/**
 * Background music, made live in the browser with Web Audio: no audio files to download or
 * license, and it never repeats exactly. Two moods:
 * - calm: the website. Slow, warm pad chords, a few soft bells, a long reverb.
 * - recap: the story. An upbeat funk groove: punchy drums, a bouncy bass, chord stabs and fills.
 * Moving between them crossfades. Browsers only allow sound after a tap or key press, so it
 * starts on the first one (unless the visitor turned it off), and keeps playing across pages.
 */

export type Mood = 'calm' | 'recap'

const KEY = 'unwrapped.music'
const LEVEL: Record<Mood, number> = { calm: 0.16, recap: 0.2 }
const FADE = 2.2

type Listener = (on: boolean) => void
const listeners = new Set<Listener>()
let ctx: AudioContext | null = null
let engine: Engine | null = null
let timer: ReturnType<typeof setInterval> | null = null
let playing = false
let mood: Mood = 'calm'

/** The visitor's choice; music is on unless they turned it off. */
export const wantsMusic = () => {
  try {
    return localStorage.getItem(KEY) !== 'off'
  } catch {
    return true
  }
}

export const isPlaying = () => playing

export function onMusicChange(fn: Listener) {
  listeners.add(fn)
  return () => void listeners.delete(fn)
}

const notify = () => listeners.forEach((fn) => fn(playing))

const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12)

/* ---------- Shared sound sources ---------- */

/** A reverb from decaying noise: a big, soft room. */
function makeReverb(c: AudioContext, seconds: number): ConvolverNode {
  const len = Math.round(c.sampleRate * seconds)
  const buf = c.createBuffer(2, len, c.sampleRate)
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch)
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 2.6
  }
  const conv = c.createConvolver()
  conv.buffer = buf
  return conv
}

function makeNoise(c: AudioContext): AudioBuffer {
  const buf = c.createBuffer(1, c.sampleRate, c.sampleRate)
  const d = buf.getChannelData(0)
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
  return buf
}

/** A held chord: two slightly detuned voices per note, swelling in and out. */
function pad(c: AudioContext, into: AudioNode, at: number, length: number, notes: number[], level: number, attack: number) {
  const end = at + length + attack
  for (const midi of notes) {
    const g = c.createGain()
    g.gain.setValueAtTime(0, at)
    g.gain.linearRampToValueAtTime(level, at + attack)
    g.gain.setValueAtTime(level, at + length - 0.3)
    g.gain.linearRampToValueAtTime(0, end)
    g.connect(into)
    for (const [type, cents] of [['sine', -6], ['triangle', 7]] as const) {
      const o = c.createOscillator()
      o.type = type
      o.frequency.value = hz(midi)
      o.detune.value = cents
      o.connect(g)
      o.start(at)
      o.stop(end + 0.1)
    }
  }
}

/** A plucked or struck note that fades away. */
function pluck(c: AudioContext, into: AudioNode[], at: number, midi: number, level: number, decay: number, type: OscillatorType = 'sine') {
  const g = c.createGain()
  g.gain.setValueAtTime(0, at)
  g.gain.linearRampToValueAtTime(level, at + 0.015)
  g.gain.exponentialRampToValueAtTime(0.0001, at + decay)
  const o = c.createOscillator()
  o.type = type
  o.frequency.value = hz(midi)
  o.connect(g)
  into.forEach((n) => g.connect(n))
  o.start(at)
  o.stop(at + decay + 0.05)
}

/* ---------- Moods ---------- */

interface Player {
  out: GainNode
  /** Schedules everything due before `until`. */
  schedule(until: number): void
  /** Picks up from `at` after being silent. */
  restart(at: number): void
}

// Calm: Cmaj9 → Am9 → Fmaj9 → G6sus, open voicings; bells from C major pentatonic.
function calm(c: AudioContext, bus: AudioNode): Player {
  const CHORDS = [
    [48, 55, 59, 62, 64],
    [45, 52, 55, 59, 64],
    [41, 48, 52, 55, 57],
    [43, 50, 52, 55, 60],
  ]
  const BELLS = [72, 74, 76, 79, 81, 84, 86, 88]
  const SECONDS = 9

  const out = c.createGain()
  out.gain.value = 0
  out.connect(bus)
  const room = makeReverb(c, 5)
  const wet = c.createGain()
  wet.gain.value = 0.55
  room.connect(wet).connect(out)
  // A slowly breathing low-pass, so the pad never sounds static.
  const tone = c.createBiquadFilter()
  tone.type = 'lowpass'
  tone.frequency.value = 900
  tone.Q.value = 0.4
  const lfo = c.createOscillator()
  const depth = c.createGain()
  lfo.frequency.value = 0.05
  depth.gain.value = 350
  lfo.connect(depth).connect(tone.frequency)
  lfo.start()
  tone.connect(out)
  tone.connect(room)

  let next = 0
  let n = 0
  let bell = 0
  return {
    out,
    restart(at) {
      next = at
      bell = at + 3
    },
    schedule(until) {
      while (next < until) {
        pad(c, tone, next, SECONDS, CHORDS[n++ % CHORDS.length], 0.05, 3.5)
        next += SECONDS
      }
      while (bell < until) {
        pluck(c, [room, out], bell, BELLS[Math.floor(Math.random() * BELLS.length)], 0.035, 3.5)
        bell += 2.5 + Math.random() * 4
      }
    },
  }
}

// Recap: an upbeat funk groove at 104 bpm, one chord a bar: Dm9 → G13 → Cmaj9 → A7.
// Punchy kick, claps on 2 and 4, busy hats, a bouncy plucked bass and offbeat chord stabs.
function recap(c: AudioContext, bus: AudioNode): Player {
  const BPM = 104
  const STEP = 60 / BPM / 4 // sixteenth notes
  const SWING = STEP * 0.12
  const CHORDS = [
    { root: 38, keys: [53, 57, 60, 64], scale: [62, 65, 67, 69, 72, 74] },
    { root: 43, keys: [53, 59, 64, 67], scale: [62, 65, 67, 71, 74, 76] },
    { root: 36, keys: [52, 55, 59, 62], scale: [60, 64, 67, 69, 72, 76] },
    { root: 45, keys: [55, 61, 64, 67], scale: [61, 64, 67, 69, 73, 76] },
  ]
  // Bass: [step in bar, semitones above the root].
  const BASS: [number, number][] = [[0, 0], [3, 12], [6, 0], [8, 7], [10, 10], [11, 12], [14, 0]]
  const STABS = [2, 7, 10, 13]
  const noise = makeNoise(c)

  const out = c.createGain()
  out.gain.value = 0
  out.connect(bus)
  const room = makeReverb(c, 1.6)
  const wet = c.createGain()
  wet.gain.value = 0.25
  room.connect(wet).connect(out)

  const kick = (at: number, level: number) => {
    const o = c.createOscillator()
    const g = c.createGain()
    o.frequency.setValueAtTime(140, at)
    o.frequency.exponentialRampToValueAtTime(48, at + 0.1)
    g.gain.setValueAtTime(level, at)
    g.gain.exponentialRampToValueAtTime(0.0001, at + 0.3)
    o.connect(g).connect(out)
    o.start(at)
    o.stop(at + 0.32)
  }
  const hiss = (at: number, level: number, decay: number, type: BiquadFilterType, freq: number, toRoom: boolean) => {
    const src = c.createBufferSource()
    src.buffer = noise
    const f = c.createBiquadFilter()
    f.type = type
    f.frequency.value = freq
    const g = c.createGain()
    g.gain.setValueAtTime(level, at)
    g.gain.exponentialRampToValueAtTime(0.0001, at + decay)
    src.connect(f).connect(g).connect(out)
    if (toRoom) g.connect(room)
    src.start(at, Math.random() * 0.5)
    src.stop(at + decay + 0.02)
  }
  // A clap: a few quick bursts of noise.
  const clap = (at: number, level: number) => {
    for (const d of [0, 0.012, 0.024]) hiss(at + d, level * (d ? 0.6 : 1), d === 0.024 ? 0.16 : 0.03, 'bandpass', 1500, true)
  }
  // A plucked funk bass: a buzzy wave through a filter that snaps shut.
  const bass = (at: number, midi: number, length: number) => {
    const o = c.createOscillator()
    o.type = 'sawtooth'
    o.frequency.value = hz(midi)
    const f = c.createBiquadFilter()
    f.type = 'lowpass'
    f.Q.value = 6
    f.frequency.setValueAtTime(1400, at)
    f.frequency.exponentialRampToValueAtTime(180, at + 0.18)
    const g = c.createGain()
    g.gain.setValueAtTime(0.0001, at)
    g.gain.linearRampToValueAtTime(0.16, at + 0.01)
    g.gain.setValueAtTime(0.16, at + length * 0.7)
    g.gain.exponentialRampToValueAtTime(0.0001, at + length)
    o.connect(f).connect(g).connect(out)
    o.start(at)
    o.stop(at + length + 0.02)
  }
  // A short, bright chord stab, like a funk keyboard.
  const stab = (at: number, notes: number[], level: number) => {
    const f = c.createBiquadFilter()
    f.type = 'lowpass'
    f.frequency.value = 2600
    const g = c.createGain()
    g.gain.setValueAtTime(0, at)
    g.gain.linearRampToValueAtTime(level, at + 0.008)
    g.gain.exponentialRampToValueAtTime(0.0001, at + 0.22)
    f.connect(g)
    g.connect(out)
    g.connect(room)
    for (const midi of notes) {
      for (const type of ['square', 'triangle'] as const) {
        const o = c.createOscillator()
        o.type = type
        o.frequency.value = hz(midi)
        o.connect(f)
        o.start(at)
        o.stop(at + 0.25)
      }
    }
  }

  let next = 0
  let step = 0
  return {
    out,
    restart(at) {
      next = at
      step = 0
    },
    schedule(until) {
      while (next < until) {
        const inBar = step % 16
        const bar = Math.floor(step / 16)
        const chord = CHORDS[bar % CHORDS.length]
        const at = next + (inBar % 2 ? SWING : 0)

        if (inBar === 0 || inBar === 6 || inBar === 10) kick(at, inBar === 0 ? 0.6 : 0.45)
        if (inBar === 4 || inBar === 12) clap(at, 0.16)
        if ((inBar === 7 || inBar === 15) && Math.random() < 0.5) hiss(at, 0.035, 0.08, 'bandpass', 2200, false) // ghost notes
        if (inBar === 14) hiss(at, 0.05, 0.22, 'highpass', 8000, false) // open hat
        else hiss(at, inBar % 4 === 2 ? 0.04 : 0.018, 0.035, 'highpass', 8000, false)

        const b = BASS.find(([s]) => s === inBar)
        if (b) bass(at, chord.root + b[1], STEP * (inBar === 0 ? 2 : 1.4))
        if (STABS.includes(inBar)) stab(at, chord.keys, inBar === 2 ? 0.035 : 0.025)
        // Melody fills: now and then, a quick run of notes in the last beat of a bar.
        if (bar % 2 === 1 && inBar >= 12 && Math.random() < 0.55) {
          pluck(c, [out, room], at, chord.scale[Math.floor(Math.random() * chord.scale.length)] + 12, 0.04, 0.5, 'triangle')
        }

        step++
        next += STEP
      }
    },
  }
}

/* ---------- Engine ---------- */

interface Engine {
  players: Record<Mood, Player>
  active: Set<Mood>
}

function build(c: AudioContext): Engine {
  const comp = c.createDynamicsCompressor()
  comp.threshold.value = -18
  comp.connect(c.destination)
  return { players: { calm: calm(c, comp), recap: recap(c, comp) }, active: new Set() }
}

function fade(p: Player, to: number, seconds: number) {
  const now = ctx!.currentTime
  p.out.gain.cancelScheduledValues(now)
  p.out.gain.setValueAtTime(p.out.gain.value, now)
  p.out.gain.linearRampToValueAtTime(to, now + seconds)
}

/** Looks a few seconds ahead and schedules what's due, for the moods that are sounding. */
function tick() {
  const until = ctx!.currentTime + 2
  for (const m of engine!.active) engine!.players[m].schedule(until)
}

function bringIn(m: Mood, seconds: number) {
  const e = engine!
  if (!e.active.has(m)) {
    e.players[m].restart(ctx!.currentTime + 0.1)
    e.active.add(m)
  }
  fade(e.players[m], LEVEL[m], seconds)
}

function letGo(m: Mood) {
  const e = engine!
  if (!e.active.has(m)) return
  fade(e.players[m], 0, FADE)
  // Stop scheduling once it's silent; what's already queued fades with it.
  setTimeout(() => {
    if (m !== mood || !playing) e.active.delete(m)
  }, FADE * 1000 + 200)
}

/**
 * Starts the music now if the browser allows sound, otherwise as soon as it does (after the
 * first tap or key press). Safe to call any number of times.
 */
export function startMusic() {
  if (playing) return
  try {
    ctx ??= new AudioContext()
    engine ??= build(ctx)
  } catch {
    return // No Web Audio: stay quiet.
  }
  const c = ctx
  const begin = () => {
    if (playing || c.state !== 'running' || !wantsMusic()) return
    playing = true
    bringIn(mood, 4)
    tick()
    timer ??= setInterval(tick, 500)
    notify()
  }
  c.onstatechange = begin
  // Without a tap first, browsers keep this pending until one happens.
  void c.resume().then(begin, () => {})
  begin()
}

/** On (and audible), waiting for the browser to allow sound, or turned off. */
export type MusicState = 'on' | 'waiting' | 'off'
export const musicState = (): MusicState => (playing ? 'on' : wantsMusic() ? 'waiting' : 'off')

export function stopMusic() {
  if (!playing || !ctx || !engine) return
  playing = false
  notify()
  for (const m of engine.active) fade(engine.players[m], 0, 1.2)
  const c = ctx
  setTimeout(() => {
    if (playing) return
    engine!.active.clear()
    if (timer) clearInterval(timer)
    timer = null
    void c.suspend()
  }, 1400)
}

/** Switches between the website's calm music and the recap's funk groove, with a crossfade. */
export function setMood(next: Mood) {
  if (next === mood) return
  const prev = mood
  mood = next
  if (!playing || !engine) return
  letGo(prev)
  bringIn(next, FADE)
}

export function setMusic(on: boolean) {
  try {
    localStorage.setItem(KEY, on ? 'on' : 'off')
  } catch {
    /* private mode */
  }
  notify()
  if (on) startMusic()
  else stopMusic()
}

/**
 * Music on from the start: tries right away (browsers allow it for sites people play media on
 * often), and otherwise starts on the first tap or key press, which every browser requires.
 */
export function startOnFirstGesture() {
  if (wantsMusic()) startMusic()
  const events = ['pointerdown', 'keydown', 'touchend'] as const
  const off = () => events.forEach((e) => window.removeEventListener(e, go, true))
  function go() {
    off()
    if (wantsMusic()) startMusic()
  }
  events.forEach((e) => window.addEventListener(e, go, true))
  return off
}
