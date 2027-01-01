export interface Store<T extends object> {
  get(): T
  set(patch: Partial<T> | ((state: T) => Partial<T>)): void
  subscribe(listener: () => void): () => void
}

/** A tiny external store: views subscribe to slices with watch(). */
export const createStore = <T extends object>(initial: T): Store<T> => {
  let state = initial
  const listeners = new Set<() => void>()
  return {
    get: () => state,
    set(patch) {
      const next = typeof patch === 'function' ? patch(state) : patch
      const changed = (Object.keys(next) as (keyof T)[]).some((key) => !Object.is(state[key], next[key]))
      if (!changed) return
      state = { ...state, ...next }
      for (const listener of listeners) listener()
    },
    subscribe(listener) {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
  }
}

/** Calls `effect` with the current slice and whenever it changes (by Object.is). */
export const watch = <T extends object, S>(
  store: Store<T>,
  selector: (state: T) => S,
  effect: (value: S) => void,
): (() => void) => {
  let current = selector(store.get())
  effect(current)
  return store.subscribe(() => {
    const next = selector(store.get())
    if (Object.is(current, next)) return
    current = next
    effect(next)
  })
}

type Handler<T> = (payload: T) => void

export const createEmitter = <Events extends Record<string, unknown>>() => {
  const handlers = new Map<keyof Events, Set<Handler<never>>>()
  return {
    on<K extends keyof Events>(event: K, handler: Handler<Events[K]>): () => void {
      const set = handlers.get(event) ?? new Set()
      set.add(handler as Handler<never>)
      handlers.set(event, set)
      return () => set.delete(handler as Handler<never>)
    },
    emit<K extends keyof Events>(event: K, payload: Events[K]): void {
      for (const handler of handlers.get(event) ?? []) (handler as Handler<Events[K]>)(payload)
    },
  }
}
