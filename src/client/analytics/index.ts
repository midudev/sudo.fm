/**
 * Wires the radio's lifecycle to PlayTracker and the transport. Analytics
 * state lives here only; the player never reads it.
 */
import type { ClientEvent } from '../../shared/events.ts'
import { currentSession, markStartedInSession, randomId } from '../lib/ids.ts'
import type { ChangeReason, Radio } from '../player/radio.ts'
import { PlayTracker, type EndReason } from './playTracker.ts'
import { createTransport } from './transport.ts'

const HEARTBEAT_MS = 30_000

const endReason = (reason: ChangeReason): EndReason =>
  reason === 'auto' ? 'ended' : reason === 'error' ? 'error' : 'skip'

export const startAnalytics = (radio: Radio): void => {
  const transport = createTransport(() => currentSession().id)
  let tracker: PlayTracker | null = null

  const emit = (event: ClientEvent) => {
    if (event.type === 'start') markStartedInSession(event.trackId)
    transport.push(event)
  }
  const now = () => performance.now()

  radio.on('trackchange', ({ track, reason }) => {
    tracker?.finish(endReason(reason))
    tracker = new PlayTracker(
      {
        trackId: track.id,
        duration: track.duration,
        playId: randomId(),
        startedBefore: currentSession().started.includes(track.id),
        replayIntent: reason === 'previous',
      },
      emit,
    )
    transport.flushSoon()
  })
  radio.on('playing', ({ position }) => tracker?.playing(position, now()))
  radio.on('progress', ({ position, rate }) => tracker?.progress(position, now(), rate))
  radio.on('pause', ({ position }) => tracker?.pause(position, now()))
  radio.on('seeking', () => tracker?.seeking())
  radio.on('seeked', ({ position, playing }) => tracker?.seeked(position, now(), playing))
  radio.on('ended', ({ position }) => {
    tracker?.ended(position, now())
    transport.flushSoon()
  })

  setInterval(() => {
    tracker?.flushListen()
    transport.flush()
  }, HEARTBEAT_MS)

  const leave = () => {
    tracker?.flushListen()
    transport.flush({ beacon: true })
  }
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') leave()
  })
  window.addEventListener('pagehide', leave)
}
