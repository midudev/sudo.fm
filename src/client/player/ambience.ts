/**
 * Hybrid ambient soundscape & real vinyl audio DSP engine (Web Audio API).
 *
 * - Natural environments (rain, storm, cafe chatter, fireplace, night train)
 *   play real, permissively licensed stereo field recordings (`public/ambience/*.m4a`)
 *   fetched lazily on first use, trimmed of codec padding, and equal-power
 *   crossfaded in PCM memory for zero-gap infinite looping in every browser.
 * - `vinyl` processes the live signal of the radio's `<audio>` elements through an authentic
 *   analog vinyl DSP chain (warm low-pass roll-off, mid-bass body, soft tube
 *   saturation, 33⅓ RPM wow & flutter pitch drift) blended seamlessly with
 *   subtle organic needle crackle. At 0%, the music stays 100% transparent.
 *
 * Created once outside the UI.
 */
import { AMBIENCE_BY_KEY, AMBIENCE_CHANNELS, AMBIENCE_KEYS, type AmbienceKey } from '../../shared/ambience.ts'
import { local } from '../lib/storage.ts'
import { createStore } from '../lib/store.ts'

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

interface ChannelRuntime {
  gain: GainNode
  buffer: AudioBuffer | null
  source: AudioBufferSourceNode | null
  fetchPromise: Promise<AudioBuffer | null> | null
  stopTimer: number | null
  generation: number
}

interface VinylDspChain {
  dryGain: GainNode
  wetGain: GainNode
  hp: BiquadFilterNode
  warmth: BiquadFilterNode
  presence: BiquadFilterNode
  lp: BiquadFilterNode
  wowDepth: GainNode
  flutterDepth: GainNode
}

const STORAGE_KEY = 'ambience'
const RAMP_S = 0.24
const MASTER_GAIN = 0.92
/** Time constant of a master volume change: instant to the ear, without clicks. */
const OUTPUT_SMOOTHING_S = 0.02
const LOOP_XFADE_S = 0.35
const SILENCE_THRESHOLD = 0.0006 // ~ -64 dB to strip MP3 codec padding

const clamp01 = (n: number) => Math.min(1, Math.max(0, n))

const getAudioContextCtor = (): typeof AudioContext | null => {
  if (typeof window === 'undefined') return null
  const w = window as Window & { webkitAudioContext?: typeof AudioContext }
  return window.AudioContext ?? w.webkitAudioContext ?? null
}

/** Deterministic PRNG for organic vinyl crackle and offline fallback textures. */
const mulberry32 = (seed: number) => {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Warm asymmetric soft-clipping curve evoking analog phono preamp / cartridge warmth. */
const createWarmSaturationCurve = (drive = 2.1): Float32Array<ArrayBuffer> => {
  const n = 2048
  const curve = new Float32Array(new ArrayBuffer(n * 4))
  const norm = Math.tanh(drive)
  for (let i = 0; i < n; i++) {
    const x = (i * 2) / (n - 1) - 1
    // Gentle even-order warmth + smooth tanh soft saturation
    const biased = x + 0.06 * x * x
    curve[i] = Math.tanh(drive * biased) / norm
  }
  return curve
}

/**
 * Strips MP3/AAC encoder padding silence at start/end and applies a short
 * equal-power crossfade over the loop boundary so `source.loop = true` is
 * sample-accurately gapless in every browser (including Safari).
 */
const makeSeamlessLoopBuffer = (ctx: AudioContext, decoded: AudioBuffer): AudioBuffer => {
  const chCount = decoded.numberOfChannels
  const sr = decoded.sampleRate
  const total = decoded.length
  if (total < sr) return decoded

  const maxTrim = Math.min(Math.floor(sr * 0.25), Math.floor(total / 8))
  let start = 0
  outerStart: for (let i = 0; i < maxTrim; i++) {
    for (let c = 0; c < chCount; c++) {
      if (Math.abs(decoded.getChannelData(c)[i]!) > SILENCE_THRESHOLD) {
        start = i
        break outerStart
      }
    }
  }

  let end = total
  outerEnd: for (let i = total - 1; i >= total - maxTrim; i--) {
    for (let c = 0; c < chCount; c++) {
      if (Math.abs(decoded.getChannelData(c)[i]!) > SILENCE_THRESHOLD) {
        end = i + 1
        break outerEnd
      }
    }
  }

  const trimmedLen = end - start
  const fadeFrames = Math.min(Math.floor(sr * LOOP_XFADE_S), Math.floor(trimmedLen / 6))
  const outLen = trimmedLen - fadeFrames
  if (outLen <= fadeFrames) return decoded

  const out = ctx.createBuffer(chCount, outLen, sr)
  for (let c = 0; c < chCount; c++) {
    const src = decoded.getChannelData(c)
    const dst = out.getChannelData(c)
    for (let i = 0; i < outLen; i++) {
      if (i < fadeFrames) {
        const t = i / fadeFrames
        const wHead = Math.sin(t * Math.PI * 0.5)
        const wTail = Math.cos(t * Math.PI * 0.5)
        dst[i] = src[start + i]! * wHead + src[start + outLen + i]! * wTail
      } else {
        dst[i] = src[start + i]!
      }
    }
  }
  return out
}

/** Organic stereo vinyl surface warmth + gentle dust ticks & micro-pops. */
const createVinylBuffer = (ctx: AudioContext, seconds = 12): AudioBuffer => {
  const length = Math.floor(ctx.sampleRate * seconds)
  const buffer = ctx.createBuffer(2, length, ctx.sampleRate)
  for (let ch = 0; ch < 2; ch++) {
    const out = buffer.getChannelData(ch)
    const rand = mulberry32(4207 + ch * 1337)
    let lp1 = 0
    let lp2 = 0
    let popEnv = 0
    let popSign = 1
    for (let i = 0; i < length; i++) {
      const white = rand() * 2 - 1
      lp1 = lp1 * 0.91 + white * 0.09
      lp2 = lp2 * 0.96 + lp1 * 0.04
      let sample = lp2 * 0.075 + lp1 * 0.02

      const r = rand()
      if (r < 0.00016) {
        popEnv = 0.22 + rand() * 0.2
        popSign = rand() > 0.5 ? 1 : -1
      } else if (r < 0.00095) {
        sample += (rand() * 2 - 1) * 0.07
      }
      if (popEnv > 0.001) {
        sample += popSign * popEnv * (0.5 + 0.5 * (rand() * 2 - 1))
        popEnv *= 0.86
      }
      out[i] = sample
    }
    const fade = Math.min(4096, Math.floor(length / 10))
    for (let i = 0; i < fade; i++) {
      const t = i / fade
      const wHead = Math.sin(t * Math.PI * 0.5)
      const wTail = Math.cos(t * Math.PI * 0.5)
      out[i] = out[i]! * wHead + out[length - fade + i]! * wTail
    }
  }
  return buffer
}

/** Deep, warm stereo Brownian noise for masking office or city chatter. */
const createBrownNoiseBuffer = (ctx: AudioContext, seconds = 12): AudioBuffer => {
  const length = Math.floor(ctx.sampleRate * seconds)
  const buffer = ctx.createBuffer(2, length, ctx.sampleRate)
  for (let ch = 0; ch < 2; ch++) {
    const out = buffer.getChannelData(ch)
    const rand = mulberry32(9103 + ch * 1777)
    let last = 0
    for (let i = 0; i < length; i++) {
      const white = rand() * 2 - 1
      last = (last + 0.02 * white) / 1.02
      out[i] = last * 1.9
    }
    const fade = Math.min(4096, Math.floor(length / 10))
    for (let i = 0; i < fade; i++) {
      const t = i / fade
      out[i] = out[i]! * Math.sin(t * Math.PI * 0.5) + out[length - fade + i]! * Math.cos(t * Math.PI * 0.5)
    }
  }
  return buffer
}

/** Gentle stereo pink-noise fallback ONLY used if an audio file fails to fetch offline. */
const createFallbackNoiseBuffer = (ctx: AudioContext, seed: number, seconds = 6): AudioBuffer => {
  const length = Math.floor(ctx.sampleRate * seconds)
  const buffer = ctx.createBuffer(2, length, ctx.sampleRate)
  for (let ch = 0; ch < 2; ch++) {
    const out = buffer.getChannelData(ch)
    const rand = mulberry32(seed + ch * 997)
    let b0 = 0
    let b1 = 0
    let b2 = 0
    let b3 = 0
    for (let i = 0; i < length; i++) {
      const white = rand() * 2 - 1
      b0 = 0.997 * b0 + white * 0.029
      b1 = 0.985 * b1 + white * 0.052
      b2 = 0.95 * b2 + white * 0.095
      b3 = 0.85 * b3 + white * 0.14
      out[i] = (b0 + b1 + b2 + b3) * 0.18
    }
    const fade = Math.min(2048, Math.floor(length / 10))
    for (let i = 0; i < fade; i++) {
      const t = i / fade
      out[i] = out[i]! * Math.sin(t * Math.PI * 0.5) + out[length - fade + i]! * Math.cos(t * Math.PI * 0.5)
    }
  }
  return buffer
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
  let master: GainNode | null = null
  /** The radio's gain, which also rules over the ambience. */
  let output = 1
  let runtimes: Record<AmbienceKey, ChannelRuntime> | null = null
  let vinylDsp: VinylDspChain | null = null
  let vinylDspFailed = false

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

  const ensureGraph = (): AudioContext | null => {
    if (!supported) return null
    if (ctx && master && runtimes) {
      if (ctx.state === 'suspended') void ctx.resume()
      return ctx
    }
    const Ctor = getAudioContextCtor()
    if (!Ctor) return null
    ctx = new Ctor()

    master = ctx.createGain()
    master.gain.value = MASTER_GAIN * output
    master.connect(ctx.destination)

    const map = {} as Record<AmbienceKey, ChannelRuntime>
    for (const def of AMBIENCE_CHANNELS) {
      const gain = ctx.createGain()
      gain.gain.value = 0

      if (def.key === 'vinyl') {
        const hp = ctx.createBiquadFilter()
        hp.type = 'highpass'
        hp.frequency.value = 340
        const lp = ctx.createBiquadFilter()
        lp.type = 'lowpass'
        lp.frequency.value = 5400
        gain.connect(hp)
        hp.connect(lp)
        lp.connect(master)
      } else if (def.key === 'brown') {
        const lp = ctx.createBiquadFilter()
        lp.type = 'lowpass'
        lp.frequency.value = 520
        gain.connect(lp)
        lp.connect(master)
      } else {
        gain.connect(master)
      }

      map[def.key] = {
        gain,
        buffer:
          def.key === 'vinyl'
            ? createVinylBuffer(ctx, 12)
            : def.key === 'brown'
              ? createBrownNoiseBuffer(ctx, 12)
              : null,
        source: null,
        fetchPromise: null,
        stopTimer: null,
        generation: 0,
      }
    }
    runtimes = map
    return ctx
  }

  /**
   * Lazily intercepts `radioAudio` the first time the user activates Vinyl,
   * routing the live music through a dry/wet analog vinyl DSP processor
   * (warm EQ, soft cartridge saturation, and 33⅓ RPM wow/flutter pitch drift).
   */
  const ensureVinylDsp = (audioCtx: AudioContext): VinylDspChain | null => {
    if (vinylDsp) return vinylDsp
    if (vinylDspFailed || radioAudio.length === 0) return null
    try {
      const mediaSources = radioAudio.map((element) => audioCtx.createMediaElementSource(element))
      const musicOut = audioCtx.createGain()
      musicOut.gain.value = 1
      musicOut.connect(audioCtx.destination)

      const dryGain = audioCtx.createGain()
      dryGain.gain.value = 1
      for (const source of mediaSources) source.connect(dryGain)
      dryGain.connect(musicOut)

      // Wet analog vinyl chain
      const hp = audioCtx.createBiquadFilter()
      hp.type = 'highpass'
      hp.frequency.value = 95
      hp.Q.value = 0.7

      const warmth = audioCtx.createBiquadFilter()
      warmth.type = 'peaking'
      warmth.frequency.value = 230
      warmth.Q.value = 0.85
      warmth.gain.value = 3.2

      const presence = audioCtx.createBiquadFilter()
      presence.type = 'peaking'
      presence.frequency.value = 1150
      presence.Q.value = 0.7
      presence.gain.value = 1.8

      const lp = audioCtx.createBiquadFilter()
      lp.type = 'lowpass'
      lp.frequency.value = 4600
      lp.Q.value = 0.85

      const shaper = audioCtx.createWaveShaper()
      shaper.curve = createWarmSaturationCurve(2.1)
      shaper.oversample = '2x'

      // Turntable pitch warble: 33⅓ RPM (~0.555 Hz) wow + subtle belt flutter (5.4 Hz)
      const delay = audioCtx.createDelay(0.1)
      delay.delayTime.value = 0.014

      const wowOsc = audioCtx.createOscillator()
      wowOsc.type = 'sine'
      wowOsc.frequency.value = 0.555
      const wowDepth = audioCtx.createGain()
      wowDepth.gain.value = 0
      wowOsc.connect(wowDepth)
      wowDepth.connect(delay.delayTime)
      wowOsc.start()

      const flutterOsc = audioCtx.createOscillator()
      flutterOsc.type = 'sine'
      flutterOsc.frequency.value = 5.4
      const flutterDepth = audioCtx.createGain()
      flutterDepth.gain.value = 0
      flutterOsc.connect(flutterDepth)
      flutterDepth.connect(delay.delayTime)
      flutterOsc.start()

      const wetGain = audioCtx.createGain()
      wetGain.gain.value = 0

      for (const source of mediaSources) source.connect(hp)
      hp.connect(warmth)
      warmth.connect(presence)
      presence.connect(lp)
      lp.connect(shaper)
      shaper.connect(delay)
      delay.connect(wetGain)
      wetGain.connect(musicOut)

      vinylDsp = { dryGain, wetGain, hp, warmth, presence, lp, wowDepth, flutterDepth }
      return vinylDsp
    } catch {
      vinylDspFailed = true
      return null
    }
  }

  const updateVinylDsp = (audioCtx: AudioContext, level: number, seconds: number) => {
    const dsp = level > 0 ? ensureVinylDsp(audioCtx) : vinylDsp
    if (!dsp) return
    const now = audioCtx.currentTime
    const ramp = (param: AudioParam, target: number) => {
      param.cancelScheduledValues(now)
      param.setValueAtTime(param.value, now)
      param.linearRampToValueAtTime(target, now + seconds)
    }

    if (level <= 0) {
      ramp(dsp.dryGain.gain, 1)
      ramp(dsp.wetGain.gain, 0)
      ramp(dsp.wowDepth.gain, 0)
      ramp(dsp.flutterDepth.gain, 0)
      return
    }

    // Immediate audible warmth even at 30–50%, deepening smoothly up to 100%.
    const wet = Math.min(1, 0.35 + level * 0.65)
    const dry = Math.max(0, 1 - wet)
    const lpFreq = Math.round(7200 * Math.pow(2100 / 7200, level)) // 7.2 kHz → 2.1 kHz
    const hpFreq = Math.round(65 + level * 120) // 65 Hz → 185 Hz

    ramp(dsp.dryGain.gain, dry)
    ramp(dsp.wetGain.gain, wet * 1.1) // gentle makeup gain to match original loudness
    ramp(dsp.hp.frequency, hpFreq)
    ramp(dsp.lp.frequency, lpFreq)
    ramp(dsp.warmth.gain, 1.8 + level * 2.6)
    ramp(dsp.presence.gain, 0.8 + level * 1.6)
    ramp(dsp.wowDepth.gain, 0.0005 + level * 0.0018)
    ramp(dsp.flutterDepth.gain, 0.00008 + level * 0.00022)
  }

  const loadBuffer = async (audioCtx: AudioContext, key: AmbienceKey): Promise<AudioBuffer | null> => {
    if (!runtimes) return null
    const rt = runtimes[key]
    if (rt.buffer) return rt.buffer
    if (rt.fetchPromise) return rt.fetchPromise

    const def = AMBIENCE_BY_KEY[key]
    if (!def.audioSrc) {
      rt.buffer = key === 'brown' ? createBrownNoiseBuffer(audioCtx, 12) : createVinylBuffer(audioCtx, 12)
      return rt.buffer
    }

    setLoading(key, true)
    const promise = (async () => {
      try {
        const response = await fetch(def.audioSrc!)
        if (!response.ok) throw new Error(`HTTP ${response.status}`)
        const arrayBuffer = await response.arrayBuffer()
        const decoded = await audioCtx.decodeAudioData(arrayBuffer)
        const seamless = makeSeamlessLoopBuffer(audioCtx, decoded)
        rt.buffer = seamless
        return seamless
      } catch {
        const fallback = createFallbackNoiseBuffer(audioCtx, key.charCodeAt(0) * 131, 6)
        rt.buffer = fallback
        return fallback
      } finally {
        rt.fetchPromise = null
        setLoading(key, false)
      }
    })()

    rt.fetchPromise = promise
    return promise
  }

  const ensureSourcePlaying = (audioCtx: AudioContext, rt: ChannelRuntime, buffer: AudioBuffer) => {
    if (rt.stopTimer !== null) {
      window.clearTimeout(rt.stopTimer)
      rt.stopTimer = null
    }
    if (rt.source) return
    const src = audioCtx.createBufferSource()
    src.buffer = buffer
    src.loop = true
    src.connect(rt.gain)
    src.start()
    rt.source = src
  }

  const scheduleStopSource = (rt: ChannelRuntime, gen: number, seconds: number) => {
    if (rt.stopTimer !== null) window.clearTimeout(rt.stopTimer)
    rt.stopTimer = window.setTimeout(() => {
      rt.stopTimer = null
      if (rt.generation !== gen || !rt.source) return
      try {
        rt.source.stop()
        rt.source.disconnect()
      } catch {
        // Already stopped
      }
      rt.source = null
    }, Math.ceil((seconds + 0.08) * 1000))
  }

  const rampGain = (audioCtx: AudioContext, key: AmbienceKey, level: number, seconds: number) => {
    if (!runtimes) return
    const rt = runtimes[key]
    const target = level * AMBIENCE_BY_KEY[key].gainScale
    const param = rt.gain.gain
    const now = audioCtx.currentTime
    param.cancelScheduledValues(now)
    param.setValueAtTime(param.value, now)
    param.linearRampToValueAtTime(target, now + seconds)
  }

  const setLevel = (key: AmbienceKey, rawLevel: number, seconds = RAMP_S) => {
    const level = clamp01(rawLevel)
    if (level > 0) {
      preferred[key] = level
      local.set(STORAGE_KEY, preferred)
    }
    state.set({ [key]: level } as Partial<AmbienceState>)

    if (level === 0 && !ctx) return
    const audioCtx = ensureGraph()
    if (!audioCtx || !runtimes) return

    if (key === 'vinyl') {
      updateVinylDsp(audioCtx, level, seconds)
    }

    const rt = runtimes[key]
    const gen = ++rt.generation

    if (level === 0) {
      rampGain(audioCtx, key, 0, seconds)
      scheduleStopSource(rt, gen, seconds)
      return
    }

    if (rt.buffer) {
      ensureSourcePlaying(audioCtx, rt, rt.buffer)
      rampGain(audioCtx, key, level, seconds)
      return
    }

    void loadBuffer(audioCtx, key).then((buffer) => {
      if (!buffer || rt.generation !== gen) return
      const latestLevel = state.get()[key]
      if (latestLevel <= 0) return
      if (audioCtx.state === 'suspended') void audioCtx.resume()
      ensureSourcePlaying(audioCtx, rt, buffer)
      rampGain(audioCtx, key, latestLevel, seconds)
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
    if (ctx && master) master.gain.setTargetAtTime(MASTER_GAIN * output, ctx.currentTime, OUTPUT_SMOOTHING_S)
  }

  const playChime = () => {
    const audioCtx = ensureGraph()
    if (!audioCtx) return
    const now = audioCtx.currentTime
    const freqs = [523.25, 659.25, 783.99, 987.77]
    freqs.forEach((freq, idx) => {
      const osc = audioCtx.createOscillator()
      const gain = audioCtx.createGain()
      osc.type = 'sine'
      osc.frequency.value = freq
      const start = now + idx * 0.11
      gain.gain.setValueAtTime(0.0001, start)
      gain.gain.exponentialRampToValueAtTime(0.06, start + 0.04)
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 1.4)
      osc.connect(gain)
      gain.connect(audioCtx.destination)
      osc.start(start)
      osc.stop(start + 1.5)
    })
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
