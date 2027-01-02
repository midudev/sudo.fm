/** Addresses of the site. The client bundles this file, so the text of the pages lives in `pages.ts`. */
import { LANGS, type Lang, type Localized } from './i18n.ts'
import type { VibeId } from './vibes.ts'

export const SITE_URL = 'https://sudo.fm'
export const SITE_NAME = 'sudo.fm'

/** The radio in a fixed language. `/` is the radio too, in the language of each visitor (src/worker/home.ts). */
export const HOME_PATHS: Localized = { en: '/en', es: '/es' }

/** Query parameters of the radio. */
export const TRACK_PARAM = 'track'
const CHANNEL_PARAMS: Localized = { en: 'channel', es: 'canal' }

/** The channel that an address asks for, in any language. */
export const readChannel = (params: URLSearchParams): string | null =>
  LANGS.map((lang) => params.get(CHANNEL_PARAMS[lang])).find((channel) => channel !== null) ?? null

/** Takes the channel and the track out of an address, once the radio has read them. */
export const clearRadioParams = (params: URLSearchParams): void => {
  for (const name of [TRACK_PARAM, ...Object.values(CHANNEL_PARAMS)]) params.delete(name)
}

/** Every page but the home: one for each channel, and the songs. */
export type PageId = Exclude<VibeId, 'all'> | 'songs'

export interface PageLink {
  id: PageId
  path: string
  label: string
}

/** In the order they are linked, which is the same in every language. */
export const PAGE_LINKS: Readonly<Record<Lang, readonly PageLink[]>> = {
  en: [
    { id: 'study', path: '/lofi-for-studying', label: 'Lofi for studying' },
    { id: 'beats', path: '/lofi-for-coding', label: 'Lofi for coding' },
    { id: 'rain', path: '/lofi-with-rain', label: 'Lofi with rain' },
    { id: 'night', path: '/late-night-lofi', label: 'Late night lofi' },
    { id: 'ambient', path: '/ambient-piano-lofi', label: 'Ambient piano lofi' },
    { id: 'songs', path: '/songs', label: 'Songs and artists' },
  ],
  es: [
    { id: 'study', path: '/lofi-para-estudiar', label: 'Lo-fi para estudiar' },
    { id: 'beats', path: '/lofi-para-programar', label: 'Lo-fi para programar' },
    { id: 'rain', path: '/lofi-con-lluvia', label: 'Lo-fi con lluvia' },
    { id: 'night', path: '/lofi-de-noche', label: 'Lo-fi de noche' },
    { id: 'ambient', path: '/lofi-ambient-piano', label: 'Lo-fi ambient y piano' },
    { id: 'songs', path: '/canciones', label: 'Canciones y artistas' },
  ],
}

export const pagePath = (id: PageId, lang: Lang): string => PAGE_LINKS[lang].find((page) => page.id === id)!.path

export const channelUrl = (vibe: VibeId, lang: Lang): string => `${HOME_PATHS[lang]}?${CHANNEL_PARAMS[lang]}=${vibe}`
/** Without `home`, whoever opens it gets the radio in their own language. */
export const trackUrl = (trackId: string, home = '/'): string => `${home}?${TRACK_PARAM}=${encodeURIComponent(trackId)}`
