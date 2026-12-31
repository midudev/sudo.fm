export type RightsStatus = 'pending' | 'approved'

/**
 * A track as stored in `catalog/tracks.json` (the source of truth, versioned in Git).
 * Only tracks with `rightsStatus === 'approved' && active === true` are ever served.
 */
export interface Track {
  /** Stable slug. Never changes once created, even if the title does. */
  id: string
  title: string
  /** File name inside `audio/` (e.g. `night-shift.3f9a2c1d.mp3`). */
  file: string
  /** Seconds. */
  duration: number
  /** ISO date when the track was added to the catalog. */
  createdAt: string
  genres: string[]
  moods: string[]
  bpm?: number

  // Provenance
  source: 'suno'
  sunoUrl?: string
  /** Suno plan used when the track was generated (rights depend on it). */
  sunoPlan?: string
  /** Prompt preset from SUNO_WORKFLOW.md, useful to compare which prompts work. */
  preset?: string
  /** Full style prompt used in Suno. */
  prompt?: string

  // Rights
  rightsStatus: RightsStatus
  rightsNotes?: string
  approvedAt?: string

  active: boolean
}

/** The subset of a track that the public client receives. */
export interface PublicTrack {
  id: string
  title: string
  src: string
  duration: number
  createdAt: string
  genres: string[]
  moods: string[]
  bpm?: number
}

/** Aggregated counters for a track (all-time or for a time window). */
export interface Counters {
  impressions: number
  starts: number
  /** Sessions that started the track at least once (≈ unique listeners). */
  sessions: number
  validPlays: number
  listenSeconds: number
  skips10: number
  skips30: number
  completions: number
  replays: number
  likes: number
  unlikes: number
}

export interface TrackStats extends Counters {
  /** Track duration in seconds (from the catalog, never from the client). */
  duration: number
}
