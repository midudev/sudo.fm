import { LIMITS, type ClientEvent } from '../../shared/events.ts'

const ENDPOINT = '/api/events'
const FLUSH_AT = 20
const MAX_QUEUE = 200

/**
 * Batches events and ships them with fetch(keepalive) — or sendBeacon when
 * the page is being hidden or closed, which survives the page going away.
 */
export const createTransport = (getSessionId: () => string) => {
  let queue: ClientEvent[] = []
  let timer: ReturnType<typeof setTimeout> | undefined

  const send = async (events: ClientEvent[], beacon: boolean): Promise<boolean> => {
    const body = JSON.stringify({ sessionId: getSessionId(), events })
    if (beacon && typeof navigator.sendBeacon === 'function') {
      if (navigator.sendBeacon(ENDPOINT, new Blob([body], { type: 'application/json' }))) return true
    }
    try {
      const response = await fetch(ENDPOINT, {
        method: 'POST',
        body,
        keepalive: true,
        headers: { 'content-type': 'application/json' },
      })
      // 4xx means the server will never accept it: drop instead of retrying.
      return response.ok || (response.status >= 400 && response.status < 500)
    } catch {
      return false
    }
  }

  const flush = ({ beacon = false } = {}) => {
    clearTimeout(timer)
    while (queue.length > 0) {
      const chunk = queue.splice(0, LIMITS.maxEventsPerBatch)
      void send(chunk, beacon).then((ok) => {
        if (!ok) queue = [...chunk, ...queue].slice(-MAX_QUEUE)
      })
    }
  }

  return {
    push(event: ClientEvent) {
      queue.push(event)
      if (queue.length > MAX_QUEUE) queue = queue.slice(-MAX_QUEUE)
      if (queue.length >= FLUSH_AT) flush()
    },
    /** Flush shortly, coalescing bursts (e.g. several quick skips). */
    flushSoon(delay = 2000) {
      clearTimeout(timer)
      timer = setTimeout(() => flush(), delay)
    },
    flush,
  }
}
