/**
 * Pure deterministic live-radio schedule.
 *
 * Every listener tuned to the same channel in Live Mode hears the exact same
 * track at the exact same second, calculated purely from the track catalog and
 * wall-clock time — zero WebSockets and zero server cost.
 */
import type { PublicTrack } from './types.ts'
import { filterTracksByVibe, type VibeId } from './vibes.ts'

export interface LivePosition {
  track: PublicTrack
  /** Playback offset inside `track`, in seconds. */
  offset: number
  /** Index inside the deterministic cycle. */
  index: number
  /** Ordered deterministic playlist for the current cycle. */
  order: readonly PublicTrack[]
}

const DAY_MS = 86_400_000

/** FNV-1a 32-bit string hash for stable cross-runtime seeds. */
const hashString = (input: string): number => {
  let h = 0x811c9dc5
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }
  return h >>> 0
}

/** Deterministic Mulberry32 PRNG. */
const mulberry32 = (seed: number): (() => number) => {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Deterministically shuffles a channel's tracks for a given UTC day bucket. */
export const buildLiveOrder = <T extends Pick<PublicTrack, 'id' | 'duration' | 'genres' | 'moods'>>(
  tracks: readonly T[],
  vibe: VibeId,
  dayIndex: number,
): T[] => {
  const pool = filterTracksByVibe(tracks, vibe)
    .filter((track) => track.duration > 0)
    .sort((a, b) => a.id.localeCompare(b.id))
  if (pool.length <= 1) return pool

  const rng = mulberry32(hashString(`sudo.fm:${vibe}:${dayIndex}`))
  const copy = [...pool]
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    const tmp = copy[i]!
    copy[i] = copy[j]!
    copy[j] = tmp
  }
  return copy
}

/** Computes which track and second is on air right now for `vibe`. */
export const computeLivePosition = (
  tracks: readonly PublicTrack[],
  vibe: VibeId,
  nowMs: number = Date.now(),
): LivePosition | null => {
  const safeNow = Math.max(0, Math.floor(nowMs))
  const dayIndex = Math.floor(safeNow / DAY_MS)
  const order = buildLiveOrder(tracks, vibe, dayIndex)
  if (order.length === 0) return null

  const totalDuration = order.reduce((sum, track) => sum + track.duration, 0)
  if (!(totalDuration > 0)) return null

  const daySeconds = (safeNow % DAY_MS) / 1000
  let cursor = daySeconds % totalDuration

  for (let i = 0; i < order.length; i++) {
    const track = order[i]!
    if (cursor < track.duration || i === order.length - 1) {
      return {
        track,
        offset: Math.min(Math.max(0, cursor), Math.max(0, track.duration - 0.5)),
        index: i,
        order,
      }
    }
    cursor -= track.duration
  }
  return null
}
