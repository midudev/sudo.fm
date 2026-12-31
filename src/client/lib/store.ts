import { useSyncExternalStore } from 'react'

export interface Store<T extends object> {
  get(): T
  set(patch: Partial<T> | ((state: T) => Partial<T>)): void
  subscribe(listener: () => void): () => void
}

/** A tiny external store: components subscribe to slices with useStore(). */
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

/** Re-renders only when the selected value changes (select primitives or stable references). */
export const useStore = <T extends object, S>(store: Store<T>, selector: (state: T) => S): S =>
  useSyncExternalStore(store.subscribe, () => selector(store.get()), () => selector(store.get()))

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
