import { describe, expect, it } from 'bun:test'
import type { ClientEvent } from '../../shared/events.ts'
import { PlayTracker, type PlayContext } from './playTracker.ts'

const setup = (overrides: Partial<PlayContext> = {}) => {
  const events: ClientEvent[] = []
  const tracker = new PlayTracker(
    { trackId: 'night-shift', duration: 180, playId: 'play-12345678', startedBefore: false, replayIntent: false, ...overrides },
    (event) => events.push(event),
  )
  let now = 1_000_000
  let position = 0
  /** Plays `seconds` of audio in real time, emitting timeupdate every 250 ms. */
  const play = (seconds: number) => {
    for (let t = 0; t < seconds; t += 0.25) {
      now += 250
      position += 0.25
      tracker.progress(position, now)
    }
  }
  return {
    tracker,
    events,
    types: () => events.map((e) => e.type),
    start: () => tracker.playing(position, now),
    play,
    wait: (ms: number) => {
      now += ms
    },
    seek: (to: number, playing = true) => {
      tracker.seeking()
      position = to
      now += 50
      tracker.seeked(position, now, playing)
    },
    pause: () => tracker.pause(position, now),
    end: () => tracker.ended(position, now),
    listenTotal: () => events.reduce((sum, e) => sum + (e.type === 'listen' ? e.seconds : 0), 0),
  }
}

describe('PlayTracker: lifecycle', () => {
  it('emits an impression as soon as the track becomes current', () => {
    const { types } = setup()
    expect(types()).toEqual(['impression'])
  })

  it('emits start once, marking the first start of the session', () => {
    const t = setup()
    t.start()
    t.pause()
    t.start()
    expect(t.events.filter((e) => e.type === 'start')).toEqual([{ type: 'start', trackId: 'night-shift', playId: 'play-12345678', first: true }])
  })

  it('marks a repeated start as not first', () => {
    const t = setup({ startedBefore: true })
    t.start()
    expect(t.events.find((e) => e.type === 'start')).toMatchObject({ first: false })
    expect(t.types()).not.toContain('replay')
  })
})

describe('PlayTracker: listening time', () => {
  it('counts real playback time', () => {
    const t = setup()
    t.start()
    t.play(42)
    expect(t.tracker.listened).toBeCloseTo(42, 1)
  })

  it('does not count time while paused', () => {
    const t = setup()
    t.start()
    t.play(5)
    t.pause()
    t.wait(10 * 60_000)
    t.start()
    t.play(5)
    expect(t.tracker.listened).toBeCloseTo(10, 1)
  })

  it('does not count a seek as listening', () => {
    const t = setup()
    t.start()
    t.play(5)
    t.seek(170)
    t.play(5)
    expect(t.tracker.listened).toBeCloseTo(10, 1)
  })

  it('ignores position jumps that are faster than real time', () => {
    const t = setup()
    t.start()
    t.tracker.progress(120, 1_000_000 + 500) // 120 s of media in 0.5 s of wall time
    expect(t.tracker.listened).toBe(0)
  })

  it('never counts more than the track duration', () => {
    const t = setup({ duration: 20 })
    t.start()
    t.play(60)
    expect(t.tracker.listened).toBeCloseTo(20, 1)
  })

  it('reports listened seconds through listen heartbeats', () => {
    const t = setup()
    t.start()
    t.play(15)
    t.tracker.flushListen()
    t.play(10)
    t.tracker.finish('skip')
    expect(t.listenTotal()).toBeCloseTo(25, 0)
  })

  it('computes the listen ratio', () => {
    const t = setup({ duration: 200 })
    t.start()
    t.play(50)
    expect(t.tracker.listenRatio).toBeCloseTo(0.25, 2)
  })
})

describe('PlayTracker: valid plays', () => {
  it('emits valid_play after 10 s of real listening, once', () => {
    const t = setup()
    t.start()
    t.play(9.5)
    expect(t.types()).not.toContain('valid_play')
    t.play(20)
    expect(t.types().filter((type) => type === 'valid_play')).toHaveLength(1)
  })
})

describe('PlayTracker: skip detection', () => {
  it('emits skip_10 and skip_30 when skipped before 10 s', () => {
    const t = setup()
    t.start()
    t.play(4)
    t.tracker.finish('skip')
    expect(t.types()).toEqual(['impression', 'start', 'listen', 'skip_10', 'skip_30'])
  })

  it('emits only skip_30 when skipped between 10 and 30 s', () => {
    const t = setup()
    t.start()
    t.play(20)
    t.tracker.finish('skip')
    expect(t.types()).toContain('skip_30')
    expect(t.types()).not.toContain('skip_10')
  })

  it('is not a skip after 30 s', () => {
    const t = setup()
    t.start()
    t.play(31)
    t.tracker.finish('skip')
    expect(t.types().some((type) => type.startsWith('skip'))).toBe(false)
  })

  it('uses real listening, not position: seeking past 30 s and skipping is still a skip', () => {
    const t = setup()
    t.start()
    t.play(3)
    t.seek(90)
    t.play(2)
    t.tracker.finish('skip')
    expect(t.types()).toContain('skip_10')
  })

  it('a natural end or an error is not a skip', () => {
    for (const reason of ['ended', 'error'] as const) {
      const t = setup()
      t.start()
      t.play(3)
      t.tracker.finish(reason)
      expect(t.types().some((type) => type.startsWith('skip'))).toBe(false)
    }
  })

  it('a track that never started is not a skip', () => {
    const t = setup()
    t.tracker.finish('skip')
    expect(t.types()).toEqual(['impression'])
  })

  it('ignores events after finishing', () => {
    const t = setup()
    t.start()
    t.tracker.finish('skip')
    const count = t.events.length
    t.play(30)
    t.tracker.finish('skip')
    expect(t.events).toHaveLength(count)
  })
})

describe('PlayTracker: completion detection', () => {
  it('completes at 90 % of real listening', () => {
    const t = setup({ duration: 100 })
    t.start()
    t.play(89)
    expect(t.types()).not.toContain('complete')
    t.play(2)
    expect(t.types()).toContain('complete')
  })

  it('seeking to the end does not complete', () => {
    const t = setup({ duration: 100 })
    t.start()
    t.play(5)
    t.seek(99)
    t.play(1)
    t.end()
    t.tracker.finish('ended')
    expect(t.types()).not.toContain('complete')
    expect(t.tracker.listenRatio).toBeCloseTo(0.06, 2)
  })

  it('pausing in the middle still completes when the whole song is heard', () => {
    const t = setup({ duration: 100 })
    t.start()
    t.play(50)
    t.pause()
    t.wait(60_000)
    t.start()
    t.play(50)
    t.end()
    expect(t.types()).toContain('complete')
  })
})

describe('PlayTracker: replays', () => {
  it('emits replay when the listener deliberately goes back to a track already started', () => {
    const t = setup({ startedBefore: true, replayIntent: true })
    t.start()
    expect(t.types()).toEqual(['impression', 'start', 'replay'])
  })

  it('does not emit replay for a track that never started before', () => {
    const t = setup({ startedBefore: false, replayIntent: true })
    t.start()
    expect(t.types()).not.toContain('replay')
  })

  it('does not emit replay until playback actually starts', () => {
    const t = setup({ startedBefore: true, replayIntent: true })
    t.tracker.finish('skip')
    expect(t.types()).toEqual(['impression'])
  })
})
