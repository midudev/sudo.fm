import type { Localized } from './i18n.ts'
import type { PublicTrack, Track } from './types.ts'

export type VibeId = 'all' | 'study' | 'rain' | 'night' | 'beats' | 'ambient'

/** Client-side channel filter: any public channel or the listener's local favorites. */
export type ChannelFilter = VibeId | 'favorites'

export interface VibeDefinition {
  id: VibeId
  label: Localized
  description: Localized
  tags: readonly string[]
}

export const VIBES: readonly VibeDefinition[] = [
  {
    id: 'all',
    label: { en: 'All', es: 'Todo' },
    description: {
      en: 'Smart radio with the whole lofi selection',
      es: 'Radio inteligente con toda la selección lo-fi',
    },
    tags: [],
  },
  {
    id: 'study',
    label: { en: 'Study', es: 'Estudio' },
    description: {
      en: 'Calm, steady focus for reading or coding',
      es: 'Calma y enfoque sostenido para leer o programar',
    },
    tags: ['focus', 'calm', 'study', 'warm', 'chillhop', 'mellow'],
  },
  {
    id: 'rain',
    label: { en: 'Rain', es: 'Lluvia' },
    description: {
      en: 'Soft piano and cozy moods for a gray afternoon',
      es: 'Piano suave y atmósferas acogedoras de tarde gris',
    },
    tags: ['rainy', 'piano', 'nostalgic', 'cozy', 'dreamy'],
  },
  {
    id: 'night',
    label: { en: 'Night', es: 'Noche' },
    description: {
      en: 'Warm jazz hop and Rhodes for staying up late',
      es: 'Jazz-hop y Rhodes cálidos para trasnochar',
    },
    tags: ['late-night', 'jazz-hop', 'rhodes', 'jazz', 'nocturnal'],
  },
  {
    id: 'beats',
    label: { en: 'Beats', es: 'Beats' },
    description: {
      en: 'Lofi grooves and light boom bap to keep you moving',
      es: 'Groove lo-fi y boom-bap ligero para avanzar con ritmo',
    },
    tags: ['boom-bap', 'hip-hop', 'bossa', 'groove', 'upbeat'],
  },
  {
    id: 'ambient',
    label: { en: 'Ambient', es: 'Ambient' },
    description: {
      en: 'Slow ambient textures and soft piano for reading and deep focus',
      es: 'Texturas ambient lentas y piano suave para leer y pensar a fondo',
    },
    tags: ['ambient', 'piano', 'downtempo', 'dreamy'],
  },
] as const

const VIBE_BY_ID = new Map<string, VibeDefinition>(VIBES.map((v) => [v.id, v]))

export const isVibeId = (value: string | null | undefined): value is VibeId =>
  typeof value === 'string' && VIBE_BY_ID.has(value)

export const parseVibeId = (value: string | null | undefined): VibeId =>
  isVibeId(value) ? value : 'all'

export const trackMatchesVibe = (track: Pick<Track | PublicTrack, 'genres' | 'moods'>, vibe: VibeId): boolean => {
  if (vibe === 'all') return true
  const def = VIBE_BY_ID.get(vibe)
  if (!def || def.tags.length === 0) return true
  const trackTags = new Set([...track.genres, ...track.moods])
  return def.tags.some((tag) => trackTags.has(tag))
}

/**
 * Returns tracks matching `vibe`, or all tracks as a safe fallback if a vibe
 * currently has zero tracks so the radio never goes silent.
 */
export const filterTracksByVibe = <T extends Pick<Track | PublicTrack, 'genres' | 'moods'>>(
  tracks: readonly T[],
  vibe: VibeId,
): T[] => {
  if (vibe === 'all') return [...tracks]
  const matched = tracks.filter((track) => trackMatchesVibe(track, vibe))
  return matched.length > 0 ? matched : [...tracks]
}
