/**
 * Measures one "play" (one stint of a track being current) and emits the
 * events defined in src/shared/events.ts. Pure: no DOM, no timers, so it is
 * fully testable. Time comes in as (media position, wall-clock ms) pairs.
 *
 * Only real playback counts: a position jump is counted only if it is
 * plausible for the wall-clock time that passed, and any seek resets the
 * baseline. So pausing adds nothing and seeking to the end is not "listening".
 */
import { THRESHOLDS, type ClientEvent } from '../../shared/events.ts'

export interface PlayContext {
  trackId: string
  /** Catalog duration in seconds. */
  duration: number
  playId: string
  /** The track was already started earlier in this session. */
  startedBefore: boolean
  /** The listener deliberately came back to it (previous). */
  replayIntent: boolean
}

export type EndReason = 'skip' | 'ended' | 'error'

/** Slack for timer jitter between `timeupdate` events (seconds). */
const DRIFT_TOLERANCE = 1

export class PlayTracker {
  readonly ctx: PlayContext
  private readonly emit: (event: ClientEvent) => void
  private anchor: { position: number; at: number } | null = null
  private unflushed = 0
  listened = 0
  started = false
  finished = false
  private validSent = false
  private completeSent = false

  constructor(ctx: PlayContext, emit: (event: ClientEvent) => void) {
    this.ctx = ctx
    this.emit = emit
    this.send({ type: 'impression', trackId: ctx.trackId, playId: ctx.playId })
  }

  get listenRatio(): number {
    return this.ctx.duration > 0 ? Math.min(1, this.listened / this.ctx.duration) : 0
  }

  /** Audio is actually playing (the `playing` media event). */
  playing(position: number, now: number): void {
    if (this.finished) return
    if (!this.started) {
      this.started = true
      const { trackId, playId, startedBefore, replayIntent } = this.ctx
      this.send({ type: 'start', trackId, playId, first: !startedBefore })
      if (startedBefore && replayIntent) this.send({ type: 'replay', trackId, playId })
    }
    this.anchor = { position, at: now }
  }

  /** `timeupdate` while playing. */
  progress(position: number, now: number, rate = 1): void {
    if (this.finished || !this.anchor) return
    const media = position - this.anchor.position
    const wall = (now - this.anchor.at) / 1000
    if (media > 0 && media <= wall * Math.max(rate, 0) + DRIFT_TOLERANCE) this.add(media)
    this.anchor = { position, at: now }
  }

  pause(position: number, now: number): void {
    this.progress(position, now)
    this.anchor = null
  }

  /** Any seek invalidates the baseline: the jump itself is never counted. */
  seeking(): void {
    this.anchor = null
  }

  seeked(position: number, now: number, isPlaying: boolean): void {
    this.anchor = isPlaying ? { position, at: now } : null
  }

  ended(position: number, now: number): void {
    this.progress(position, now)
    this.anchor = null
  }

  /** Emits a `listen` heartbeat with the seconds heard since the last one. */
  flushListen(): void {
    if (this.unflushed < 0.5) return
    const seconds = Math.round(this.unflushed * 10) / 10
    this.unflushed = 0
    this.send({ type: 'listen', trackId: this.ctx.trackId, playId: this.ctx.playId, seconds })
  }

  /** The track stops being current. */
  finish(reason: EndReason): void {
    if (this.finished) return
    this.flushListen()
    this.finished = true
    this.anchor = null
    if (reason !== 'skip' || !this.started) return
    const { trackId, playId } = this.ctx
    const listened = Math.round(this.listened * 10) / 10
    if (this.listened < THRESHOLDS.skip10Seconds) this.send({ type: 'skip_10', trackId, playId, listened })
    if (this.listened < THRESHOLDS.skip30Seconds) this.send({ type: 'skip_30', trackId, playId, listened })
  }

  private add(seconds: number): void {
    const room = Math.max(0, this.ctx.duration - this.listened)
    const counted = Math.min(seconds, room)
    if (counted <= 0) return
    this.listened += counted
    this.unflushed += counted
    // Large heartbeats are split so the server never sees an implausible one.
    if (this.unflushed >= 60) this.flushListen()

    const { trackId, playId, duration } = this.ctx
    const listened = Math.round(this.listened * 10) / 10
    if (!this.validSent && this.listened >= THRESHOLDS.validPlaySeconds) {
      this.validSent = true
      this.send({ type: 'valid_play', trackId, playId, listened })
    }
    if (!this.completeSent && this.listened >= duration * THRESHOLDS.completeRatio) {
      this.completeSent = true
      this.flushListen()
      this.send({ type: 'complete', trackId, playId, listened })
    }
  }

  private send(event: ClientEvent): void {
    this.emit(event)
  }
}
