import { afterEach, beforeEach, describe, expect, jest, spyOn, test } from 'bun:test'
import { createDecks } from './decks.ts'

class FakeAudio extends EventTarget {
  src = ''
  preload = ''
  crossOrigin: string | null = null
  paused = true
  ended = false
  volume = 1
  muted = false
  loads = 0
  play() {
    this.paused = false
  }
  /** The browser has enough data and sound comes out. */
  sound() {
    this.play()
    this.dispatchEvent(new Event('playing'))
  }
  pause() {
    this.paused = true
  }
  load() {
    this.loads++
  }
  removeAttribute() {
    this.src = ''
  }
}

const setup = (canFade = true) => {
  const fakes: FakeAudio[] = []
  const decks = createDecks({
    canFade,
    createAudio: () => {
      const fake = new FakeAudio()
      fakes.push(fake)
      return fake as unknown as HTMLAudioElement
    },
  })
  decks.setOutput(0.8, false)
  const active = () => decks.active as unknown as FakeAudio
  const start = (src: string, seconds = 1) => {
    decks.load(src, seconds)
    active().sound()
    return active()
  }
  return { decks, fakes, active, start }
}

const wait = (ms: number) => jest.advanceTimersByTime(ms)

describe('decks', () => {
  beforeEach(() => {
    jest.useFakeTimers()
  })
  afterEach(() => {
    jest.useRealTimers()
  })

  test('downloads nothing until somebody is about to listen', () => {
    const { decks, fakes } = setup()
    decks.load('a', 0)
    expect(fakes.map((fake) => fake.preload)).toEqual(['none', 'none', 'none'])
    decks.warm()
    expect(fakes.map((fake) => fake.preload)).toEqual(['auto', 'none', 'none'])
  })

  test('the first track starts at full volume', () => {
    const { start } = setup()
    expect(start('a.mp3').volume).toBeCloseTo(0.8)
  })

  test('a fade in comes out of silence, from the first sound on', () => {
    const { decks, active } = setup()
    decks.load('a.mp3', 0)
    decks.fadeIn(2)
    active().play()
    wait(1000)
    expect(active().volume).toBe(0)
    active().sound()
    wait(400)
    expect(active().volume).toBeGreaterThan(0)
    expect(active().volume).toBeLessThan(0.1)
    wait(600)
    expect(active().volume).toBeCloseTo(0.4, 1)
    wait(1100)
    expect(active().volume).toBeCloseTo(0.8)
  })

  test('a page that freezes does not make the fade in jump', () => {
    const { decks, active } = setup()
    decks.load('a.mp3', 0)
    decks.fadeIn(2)
    active().sound()
    const frozen = performance.now() + 1000
    const clock = spyOn(performance, 'now').mockImplementation(() => frozen)
    wait(40)
    clock.mockRestore()
    expect(active().volume).toBeGreaterThan(0)
    expect(active().volume).toBeLessThan(0.05)
  })

  test('pausing in the middle of a fade in does not lose it', () => {
    const { decks, active } = setup()
    decks.load('a.mp3', 0)
    decks.fadeIn(2)
    active().sound()
    wait(1000)
    active().pause()
    const held = active().volume
    wait(2000)
    expect(active().volume).toBe(held)
    active().sound()
    wait(1100)
    expect(active().volume).toBeCloseTo(0.8)
  })

  test('two tracks overlap and the old one lets go of its file', () => {
    const { start } = setup()
    const a = start('a.mp3')
    const b = start('b.mp3')
    expect(b).not.toBe(a)
    expect(b.volume).toBe(0)
    wait(500)
    expect(a.paused).toBe(false)
    expect(a.volume).toBeGreaterThan(0.4)
    expect(b.volume).toBeGreaterThan(0.4)
    // Equal power: the loudness of the mix stays put
    expect(Math.hypot(a.volume, b.volume)).toBeCloseTo(0.8, 1)
    wait(600)
    expect(b.volume).toBeCloseTo(0.8)
    expect(a.paused).toBe(true)
    expect(a.src).toBe('')
  })

  test('the fade in waits until the new track sounds', () => {
    const { decks, active, start } = setup()
    const a = start('a.mp3')
    decks.load('slow.mp3', 1)
    active().play()
    wait(3000)
    expect(a.paused).toBe(true)
    expect(active().volume).toBe(0)
    active().sound()
    wait(1100)
    expect(active().volume).toBeCloseTo(0.8)
  })

  test('skipping quickly never cuts a track that is still loud', () => {
    const { start } = setup()
    const a = start('a.mp3')
    const b = start('b.mp3')
    wait(300)
    const c = start('c.mp3')
    expect(new Set([a, b, c]).size).toBe(3)
    expect(a.paused).toBe(false)
    expect(b.paused).toBe(false)
    wait(1200)
    expect([a.paused, b.paused, c.paused]).toEqual([true, true, false])
    expect(c.volume).toBeCloseTo(0.8)
  })

  test('volume and mute also reach the track that is leaving', () => {
    const { decks, start } = setup()
    const a = start('a.mp3')
    const b = start('b.mp3')
    wait(500)
    const before = a.volume
    decks.setOutput(0.4, true)
    expect(a.volume).toBeCloseTo(before / 2)
    expect([a.muted, b.muted]).toEqual([true, true])
  })

  test('pausing mid fade silences both, and resuming finishes the fade', () => {
    const { decks, start } = setup()
    const a = start('a.mp3')
    const b = start('b.mp3')
    wait(400)
    b.pause()
    decks.hush()
    expect(a.paused).toBe(true)
    const held = b.volume
    wait(2000)
    expect(b.volume).toBe(held)
    b.sound()
    wait(1000)
    expect(b.volume).toBeCloseTo(0.8)
  })

  test('a cued file is played from the deck that buffered it', () => {
    const { decks, fakes, active, start } = setup()
    start('a.mp3')
    expect(decks.cue('b.mp3')).toBe(true)
    const buffered = fakes.find((fake) => fake.src === 'b.mp3')!
    expect(buffered.paused).toBe(true)
    decks.load('b.mp3', 1)
    expect(active()).toBe(buffered)
  })

  test('from a pause there is nothing to fade', () => {
    const { decks, active, start } = setup()
    const a = start('a.mp3')
    a.pause()
    decks.load('b.mp3', 1)
    expect(active()).toBe(a)
    expect(active().volume).toBeCloseTo(0.8)
  })

  test('without volume control one element plays everything', () => {
    const { decks, active, start } = setup(false)
    const a = start('a.mp3')
    decks.fadeIn(1)
    expect(a.volume).toBeCloseTo(0.8)
    decks.cue('b.mp3')
    decks.load('b.mp3', 1)
    expect(active()).toBe(a)
    expect(a.src).toBe('b.mp3')
  })
})
