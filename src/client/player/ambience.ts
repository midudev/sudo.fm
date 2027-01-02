/**
 * Lightweight reactive facade for the ambient soundscape & vinyl DSP engine.
 *
 * Keeps state, preferred volumes, and AudioContext creation (synchronously inside
 * user gestures for Safari/iOS) in the main radio bundle, while lazily loading
 * the Web Audio DSP & buffer engine (`ambienceEngine.ts`) only when a listener
 * actually activates a sound or plays a timer chime.
 */
import { AMBIENCE_BY_KEY, AMBIENCE_KEYS, type AmbienceKey } from '../../shared/ambience.ts'
import { local } from '../lib/storage.ts'
import { createStore } from '../lib/store.ts'
import type { AmbienceEngine } from './ambienceEngine.ts'

export type { AmbienceKey }

export interface AmbienceState {
  rain: number
  storm: number
  cafe: number
  fire: number
  train: number
  vinyl: number
  brown: number
  loading: Partial<Record<AmbienceKey, boolean>>
  supported: boolean
}

const STORAGE_KEY = 'ambience'
const RAMP_S = 0.24

const clamp01 = (n: number) => Math.min(1, Math.max(0, n))

const getAudioContextCtor = (): typeof AudioContext | null => {
  if (typeof window === 'undefined') return null
  const w = window as Window & { webkitAudioContext?: typeof AudioContext }
  return window.AudioContext ?? w.webkitAudioContext ?? null
}

export type Ambience = ReturnType<typeof createAmbience>

export const createAmbience = (radioAudio: readonly HTMLAudioElement[] = []) => {
  const supported = getAudioContextCtor() !== null
  const saved = local.get<Partial<Record<AmbienceKey, number>>>(STORAGE_KEY)

  // Never auto-start sound on page load; remember preferred volumes for toggles.
  const preferred: Record<AmbienceKey, number> = {
    rain: typeof saved?.rain === 'number' && saved.rain > 0 ? clamp01(saved.rain) : AMBIENCE_BY_KEY.rain.defaultLevel,
    storm:
      typeof saved?.storm === 'number' && saved.storm > 0 ? clamp01(saved.storm) : AMBIENCE_BY_KEY.storm.defaultLevel,
    cafe: typeof saved?.cafe === 'number' && saved.cafe > 0 ? clamp01(saved.cafe) : AMBIENCE_BY_KEY.cafe.defaultLevel,
    fire: typeof saved?.fire === 'number' && saved.fire > 0 ? clamp01(saved.fire) : AMBIENCE_BY_KEY.fire.defaultLevel,
    train:
      typeof saved?.train === 'number' && saved.train > 0 ? clamp01(saved.train) : AMBIENCE_BY_KEY.train.defaultLevel,
    vinyl:
      typeof saved?.vinyl === 'number' && saved.vinyl > 0 ? clamp01(saved.vinyl) : AMBIENCE_BY_KEY.vinyl.defaultLevel,
    brown:
      typeof saved?.brown === 'number' && saved.brown > 0 ? clamp01(saved.brown) : AMBIENCE_BY_KEY.brown.defaultLevel,
  }

  const state = createStore<AmbienceState>({
    rain: 0,
    storm: 0,
    cafe: 0,
    fire: 0,
    train: 0,
    vinyl: 0,
    brown: 0,
    loading: {},
    supported,
  })

  let ctx: AudioContext | null = null
  let output = 1
  let engine: AmbienceEngine | null = null
  let enginePromise: Promise<AmbienceEngine | null> | null = null

  // Keep AudioContext awake whenever the radio resumes playback.
  for (const element of radioAudio) {
    element.addEventListener('play', () => {
      if (ctx && ctx.state === 'suspended') void ctx.resume()
    })
  }

  const setLoading = (key: AmbienceKey, isLoading: boolean) => {
    const prev = state.get().loading
    if (Boolean(prev[key]) === isLoading) return
    const next = { ...prev }
    if (isLoading) next[key] = true
    else delete next[key]
    state.set({ loading: next })
  }

  /** Creates AudioContext synchronously inside the user gesture, then loads the DSP chunk lazily. */
  const ensureEngine = (): Promise<AmbienceEngine | null> => {
    if (!supported) return Promise.resolve(null)
    if (!ctx) {
      const Ctor = getAudioContextCtor()
      if (!Ctor) return Promise.resolve(null)
      ctx = new Ctor()
    } else if (ctx.state === 'suspended') {
      void ctx.resume()
    }
    if (engine) return Promise.resolve(engine)
    if (!enginePromise) {
      const audioCtx = ctx
      enginePromise = import('./ambienceEngine.ts')
        .then(({ createAmbienceEngine }) => {
          engine = createAmbienceEngine({
            ctx: audioCtx,
            radioAudio,
            initialOutput: output,
            getLevel: (key) => state.get()[key],
            setLoading,
          })
          return engine
        })
        .catch(() => {
          enginePromise = null
          return null
        })
    }
    return enginePromise
  }

  const setLevel = (key: AmbienceKey, rawLevel: number, seconds = RAMP_S) => {
    const level = clamp01(rawLevel)
    if (level > 0) {
      preferred[key] = level
      local.set(STORAGE_KEY, preferred)
    }
    state.set({ [key]: level } as Partial<AmbienceState>)

    if (level === 0 && !engine && !enginePromise) return
    if (engine) {
      engine.setLevel(key, level, seconds)
      return
    }
    void ensureEngine().then((eng) => {
      eng?.setLevel(key, state.get()[key], seconds)
    })
  }

  const toggle = (key: AmbienceKey) => {
    const current = state.get()[key]
    setLevel(key, current > 0 ? 0 : preferred[key])
  }

  /** Crossfades from the current mix to another one. */
  const applyPreset = (preset: Partial<Record<AmbienceKey, number>>, seconds = RAMP_S) => {
    for (const key of AMBIENCE_KEYS) {
      const level = preset[key] ?? 0
      if (level !== state.get()[key]) setLevel(key, level, seconds)
    }
  }

  const muteAll = () => {
    for (const key of AMBIENCE_KEYS) {
      if (state.get()[key] > 0) setLevel(key, 0)
    }
  }

  /** Follows the radio's volume and mute. The level of each sound stays as it was. */
  const setOutput = (gain: number, muted: boolean) => {
    const next = muted ? 0 : clamp01(gain)
    if (next === output) return
    output = next
    engine?.setOutput(output)
  }

  const playChime = () => {
    if (engine) {
      engine.playChime()
      return
    }
    void ensureEngine().then((eng) => eng?.playChime())
  }

  return {
    state,
    setLevel,
    toggle,
    applyPreset,
    muteAll,
    setOutput,
    playChime,
  }
}
