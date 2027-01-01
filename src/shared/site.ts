/** Addresses of the site. The client bundles this file, so the text of the pages lives in `pages.ts`. */
import type { VibeId } from './vibes.ts'

export const SITE_URL = 'https://sudo.fm'
export const SITE_NAME = 'sudo.fm'

/** Query parameters of the radio. */
export const TRACK_PARAM = 'track'
export const CHANNEL_PARAM = 'canal'

export const CATALOG_PATH = '/canciones'

/** Every page but the home, in the order they are linked. */
export const PAGE_LINKS: readonly { path: string; label: string }[] = [
  { path: '/lofi-para-estudiar', label: 'Lo-fi para estudiar' },
  { path: '/lofi-para-programar', label: 'Lo-fi para programar' },
  { path: '/lofi-con-lluvia', label: 'Lo-fi con lluvia' },
  { path: '/lofi-de-noche', label: 'Lo-fi de noche' },
  { path: CATALOG_PATH, label: 'Canciones y artistas' },
]

export const channelUrl = (vibe: VibeId): string => `/?${CHANNEL_PARAM}=${vibe}`
export const trackUrl = (trackId: string): string => `/?${TRACK_PARAM}=${encodeURIComponent(trackId)}`
