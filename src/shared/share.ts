/**
 * Full-atmosphere URL serialization & parsing.
 * Lets listeners share their exact scene, channel, track, CRT setting, live
 * mode, room code, and ambient mix in a compact, human-readable link.
 */
import { AMBIENCE_KEYS, type AmbienceKey } from './ambience.ts'
import { SCENE_IDS, type SceneId } from './sceneIds.ts'
import { clearRadioParams, readChannel, TRACK_PARAM } from './site.ts'
import { isVibeId, type VibeId } from './vibes.ts'

export const SCENE_PARAM = 'scene'
export const CRT_PARAM = 'crt'
export const LIVE_PARAM = 'live'
export const ROOM_PARAM = 'room'

const SCENE_SET = new Set<string>(SCENE_IDS)
const ROOM_CODE_PATTERN = /^[a-z0-9]{4,16}$/

export interface SharedAtmosphere {
  track?: string
  vibe?: VibeId
  scene?: SceneId
  crt?: boolean
  live?: boolean
  room?: string
  ambience: Partial<Record<AmbienceKey, number>>
}

export const isValidRoomCode = (value: string | null | undefined): value is string =>
  typeof value === 'string' && ROOM_CODE_PATTERN.test(value)

export const parseSceneParam = (value: string | null | undefined): SceneId | null =>
  typeof value === 'string' && SCENE_SET.has(value) ? (value as SceneId) : null

const parsePercent = (value: string | null): number | undefined => {
  if (value === null || value === '') return undefined
  const num = Number(value)
  if (!Number.isFinite(num) || num < 0 || num > 100) return undefined
  return Math.round(num) / 100
}

/** Reads every atmosphere parameter from a URL query string. */
export const parseAtmosphereParams = (params: URLSearchParams): SharedAtmosphere => {
  const track = params.get(TRACK_PARAM) ?? undefined
  const rawChannel = readChannel(params)
  const vibe = isVibeId(rawChannel) ? rawChannel : undefined
  const scene = parseSceneParam(params.get(SCENE_PARAM)) ?? undefined
  const rawCrt = params.get(CRT_PARAM)
  const crt = rawCrt === '1' || rawCrt === 'true' ? true : rawCrt === '0' || rawCrt === 'false' ? false : undefined
  const rawLive = params.get(LIVE_PARAM)
  const live = rawLive === '1' || rawLive === 'true' ? true : undefined
  const rawRoom = params.get(ROOM_PARAM)?.toLowerCase()
  const room = isValidRoomCode(rawRoom) ? rawRoom : undefined

  const ambience: Partial<Record<AmbienceKey, number>> = {}
  for (const key of AMBIENCE_KEYS) {
    const level = parsePercent(params.get(key))
    if (level !== undefined && level > 0) ambience[key] = level
  }

  return { track, vibe, scene, crt, live, room, ambience }
}

/** Builds a clean relative URL capturing the current atmosphere. */
export const buildAtmosphereUrl = (
  state: {
    track?: string | null
    vibe?: VibeId
    scene?: SceneId
    crt?: boolean
    live?: boolean
    room?: string | null
    ambience?: Partial<Record<AmbienceKey, number>>
  },
  basePath = '/',
): string => {
  const params = new URLSearchParams()
  if (state.room && isValidRoomCode(state.room)) params.set(ROOM_PARAM, state.room)
  if (state.live) params.set(LIVE_PARAM, '1')
  else if (state.track) params.set(TRACK_PARAM, state.track)
  if (state.vibe && state.vibe !== 'all') params.set('channel', state.vibe)
  if (state.scene) params.set(SCENE_PARAM, state.scene)
  if (state.crt === false) params.set(CRT_PARAM, '0')
  if (state.ambience) {
    for (const key of AMBIENCE_KEYS) {
      const level = state.ambience[key]
      if (typeof level === 'number' && level > 0) {
        params.set(key, String(Math.round(Math.min(1, Math.max(0, level)) * 100)))
      }
    }
  }
  const query = params.toString()
  return query ? `${basePath}?${query}` : basePath
}

/** Removes all atmosphere parameters from `params` once hydrated. */
export const clearAtmosphereParams = (params: URLSearchParams): void => {
  clearRadioParams(params)
  for (const key of [SCENE_PARAM, CRT_PARAM, LIVE_PARAM, ...AMBIENCE_KEYS]) {
    params.delete(key)
  }
}
