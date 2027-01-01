/**
 * Like a DJ's table: a few <audio> elements that take turns, so a track can
 * fade out while the next one fades in. Only one of them is active; the radio
 * talks to that one and the others just finish leaving.
 *
 * Where the volume cannot be changed (iOS) nothing overlaps: a single element
 * plays everything and tracks cut as usual.
 */
interface Deck {
  audio: HTMLAudioElement
  /** Place in the fade, from 0 (silent) to 1 (full volume). */
  level: number
  /** Where the level is heading. */
  target: 0 | 1
  /** Length of a whole fade. */
  seconds: number
  /** It comes out of silence, not out of another track. */
  alone: boolean
  /** File buffered here and not played yet. */
  cued: string | null
}

interface Options {
  createAudio: () => HTMLAudioElement
  canFade: boolean
}

// Two can overlap, and the third catches somebody skipping quickly.
const DECK_COUNT = 3
const STEP_MS = 40
/** Some browsers freeze the page while they open the audio output. A fade in from silence waits for them instead of jumping. */
const MAX_ALONE_STEP_S = 0.2

export const createDecks = ({ createAudio, canFade }: Options) => {
  const decks = Array.from({ length: DECK_COUNT }, (): Deck => {
    const audio = createAudio()
    audio.crossOrigin = 'anonymous'
    // Not even the metadata: over HTTP/2 the browser lets most of the file in before it stops.
    audio.preload = 'none'
    return { audio, level: 0, target: 0, seconds: 1, alone: false, cued: null }
  })
  let active = decks[0]!
  let volume = 1
  let muted = false
  let timer: ReturnType<typeof setInterval> | undefined
  let steppedAt = 0

  /**
   * Equal power: two different tracks keep the same loudness while they cross.
   * That curve starts steep, so a track on its own uses its square, which also starts gently.
   */
  const apply = ({ audio, level, alone }: Deck) => {
    const power = Math.sin((level * Math.PI) / 2)
    audio.volume = volume * (alone ? power * power : power)
    audio.muted = muted
  }

  const others = () => decks.filter((deck) => deck !== active)

  const release = (deck: Deck) => {
    deck.level = 0
    deck.target = 0
    deck.cued = null
    deck.audio.pause()
    if (!deck.audio.src) return
    // Dropping the source also cancels what was left to download.
    deck.audio.removeAttribute('src')
    deck.audio.load()
  }

  const isMoving = ({ audio, level, target }: Deck) => level !== target && (target === 0 || !audio.paused)

  // A plain timer: requestAnimationFrame stops in a background tab, where a radio spends its life.
  const step = () => {
    const now = performance.now()
    const elapsed = (now - steppedAt) / 1000
    steppedAt = now
    for (const deck of decks) {
      if (!isMoving(deck)) continue
      const change = (deck.alone ? Math.min(elapsed, MAX_ALONE_STEP_S) : elapsed) / deck.seconds
      deck.level = deck.target === 1 ? Math.min(1, deck.level + change) : Math.max(0, deck.level - change)
      if (deck.level === 0) release(deck)
      else apply(deck)
    }
    if (decks.some(isMoving)) return
    clearInterval(timer)
    timer = undefined
  }

  const run = () => {
    if (timer !== undefined) return
    steppedAt = performance.now()
    timer = setInterval(step, STEP_MS)
  }

  for (const deck of decks) {
    // The fade in waits for the first sound, however long the file takes to arrive.
    deck.audio.addEventListener('playing', () => {
      if (deck !== active || deck.level === 1) return
      deck.target = 1
      run()
    })
  }

  /** Stops whatever was still fading out. */
  const hush = () => {
    for (const deck of others()) if (deck.level > 0) release(deck)
  }

  /** Buffers a file ahead of time. Returns false while every spare deck is busy. */
  const cue = (src: string): boolean => {
    const spare = others().filter((deck) => deck.level === 0)
    if (spare.some((deck) => deck.cued === src)) return true
    const deck = spare.find(({ cued }) => cued !== null) ?? spare[0]
    if (!deck) return false
    deck.cued = src
    deck.audio.preload = 'auto'
    deck.audio.src = src
    return true
  }

  /** Makes `src` the active file. If something is playing, both overlap for `seconds`. */
  const load = (src: string, seconds: number) => {
    const old = active
    const overlap = canFade && seconds > 0 && !old.audio.paused && !old.audio.ended
    const ready = canFade ? others().find((deck) => deck.cued === src) : undefined
    // A track that never got to sound leaves its deck to the next one.
    const spare = overlap && old.level > 0 ? others().sort((a, b) => a.level - b.level)[0]! : old
    const next = ready ?? spare

    active = next
    if (!ready) next.audio.src = src
    next.cued = null
    next.level = overlap ? 0 : 1
    next.target = overlap ? 0 : 1
    next.seconds = seconds
    next.alone = false
    apply(next)

    if (!overlap) hush()
    else if (old !== next) {
      old.target = 0
      old.seconds = seconds
      run()
    }
  }

  /** The active file will come out of silence, from its first sound on. */
  const fadeIn = (seconds: number) => {
    if (!canFade) return
    active.level = 0
    active.target = 0
    active.seconds = seconds
    active.alone = true
    apply(active)
  }

  return {
    elements: decks.map(({ audio }) => audio),
    canFade,
    get active() {
      return active.audio
    },
    setOutput(nextVolume: number, nextMuted: boolean) {
      volume = nextVolume
      muted = nextMuted
      decks.forEach(apply)
    },
    /** Somebody is here: gets the active file ready, so the first play is instant. */
    warm: () => {
      active.audio.preload = 'auto'
    },
    /** Safari only lets an element play on its own if a gesture touched it before. */
    unlock: () => others().forEach(({ audio, cued }) => cued === null && audio.load()),
    cue,
    load,
    fadeIn,
    hush,
  }
}
