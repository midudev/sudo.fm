import { describe, expect, test } from 'bun:test'
import { createEmitter, createStore, watch } from './store.ts'

describe('store', () => {
  test('only notifies subscribers when a field changes by Object.is', () => {
    const store = createStore({ count: 0, label: 'a' })
    let calls = 0
    store.subscribe(() => {
      calls++
    })

    store.set({ count: 0 })
    expect(calls).toBe(0)

    store.set({ count: 1 })
    expect(calls).toBe(1)
    expect(store.get()).toEqual({ count: 1, label: 'a' })

    store.set((s) => ({ count: s.count + 1 }))
    expect(calls).toBe(2)
    expect(store.get().count).toBe(2)
  })

  test('watch fires immediately and only when the selected slice changes', () => {
    const store = createStore({ count: 0, label: 'a' })
    const seen: number[] = []
    const unsub = watch(
      store,
      (s) => s.count,
      (value) => seen.push(value),
    )

    expect(seen).toEqual([0])

    store.set({ label: 'b' })
    expect(seen).toEqual([0])

    store.set({ count: 5 })
    expect(seen).toEqual([0, 5])

    unsub()
    store.set({ count: 9 })
    expect(seen).toEqual([0, 5])
  })

  test('emitter delivers payloads and unsubscribes cleanly', () => {
    const emitter = createEmitter<{ ping: number }>()
    const received: number[] = []
    const off = emitter.on('ping', (n) => received.push(n))

    emitter.emit('ping', 1)
    emitter.emit('ping', 2)
    off()
    emitter.emit('ping', 3)

    expect(received).toEqual([1, 2])
  })
})
