/**
 * Likes with optimistic UI: the heart and the counter change instantly,
 * requests for the same track are sent in order, and the server's answer
 * (or a failure) reconciles the state afterwards.
 */
import { currentSession, getListenerId } from './lib/ids.ts'
import { createStore } from './lib/store.ts'

export interface LikesState {
  counts: Record<string, number>
  liked: Record<string, boolean>
}

export type Likes = ReturnType<typeof createLikes>

export const createLikes = () => {
  const listenerId = getListenerId()
  const store = createStore<LikesState>({ counts: {}, liked: {} })
  const queues = new Map<string, Promise<void>>()

  const load = async () => {
    try {
      const response = await fetch('/api/tracks/stats', { headers: { 'x-listener-id': listenerId } })
      if (!response.ok) return
      const data = (await response.json()) as { likes: Record<string, number>; liked: string[] }
      store.set((s) => ({
        counts: { ...data.likes, ...pendingCounts(s) },
        liked: { ...Object.fromEntries(data.liked.map((id) => [id, true])), ...pendingLiked(s) },
      }))
    } catch {
      // Offline: likes still work optimistically and reconcile later.
    }
  }

  // Keep optimistic values for tracks with requests in flight.
  const pendingCounts = (s: LikesState) => Object.fromEntries([...queues.keys()].map((id) => [id, s.counts[id] ?? 0]))
  const pendingLiked = (s: LikesState) => Object.fromEntries([...queues.keys()].map((id) => [id, s.liked[id] ?? false]))

  const adjust = (trackId: string, liked: boolean) =>
    store.set((s) => ({
      liked: { ...s.liked, [trackId]: liked },
      counts: { ...s.counts, [trackId]: Math.max(0, (s.counts[trackId] ?? 0) + (liked ? 1 : -1)) },
    }))

  const toggle = (trackId: string, onError?: () => void) => {
    const liked = !store.get().liked[trackId]
    adjust(trackId, liked)

    const run = (queues.get(trackId) ?? Promise.resolve()).then(async () => {
      try {
        const response = await fetch(`/api/like/${encodeURIComponent(trackId)}`, {
          method: liked ? 'POST' : 'DELETE',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ listenerId, sessionId: currentSession().id }),
        })
        if (!response.ok) throw new Error(`like failed: ${response.status}`)
        const data = (await response.json()) as { liked: boolean; likes: number }
        // Reconcile the count unless the listener toggled again meanwhile.
        if (store.get().liked[trackId] === data.liked) {
          store.set((s) => ({ counts: { ...s.counts, [trackId]: data.likes } }))
        }
      } catch {
        if (store.get().liked[trackId] === liked) {
          adjust(trackId, !liked)
          onError?.()
        }
      }
    })
    queues.set(trackId, run)
    void run.finally(() => {
      if (queues.get(trackId) === run) queues.delete(trackId)
    })
  }

  return { store, load, toggle }
}
