/**
 * Local favorites stored purely in localStorage: instant, private, zero
 * database and zero network requests.
 */
import { local } from './lib/storage.ts'
import { createStore } from './lib/store.ts'

export interface LikesState {
  counts: Record<string, number>
  liked: Record<string, boolean>
}

export type Likes = ReturnType<typeof createLikes>

const STORAGE_KEY = 'liked'

const readLiked = (): Record<string, boolean> => {
  const saved = local.get<string[]>(STORAGE_KEY)
  if (!Array.isArray(saved)) return {}
  return Object.fromEntries(saved.filter((id): id is string => typeof id === 'string').map((id) => [id, true]))
}

export const createLikes = () => {
  const initialLiked = readLiked()
  const initialCounts = Object.fromEntries(Object.keys(initialLiked).map((id) => [id, 1]))
  const store = createStore<LikesState>({ counts: initialCounts, liked: initialLiked })

  const load = async () => {}

  const toggle = (trackId: string, _onError?: () => void) => {
    const nextLiked = !store.get().liked[trackId]
    store.set((s) => {
      const liked = { ...s.liked, [trackId]: nextLiked }
      if (!nextLiked) delete liked[trackId]
      const counts = { ...s.counts, [trackId]: nextLiked ? 1 : 0 }
      local.set(STORAGE_KEY, Object.keys(liked))
      return { liked, counts }
    })
  }

  return { store, load, toggle }
}
