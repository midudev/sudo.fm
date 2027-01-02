/**
 * Ambient soundscape catalog and licensing metadata.
 * Pure data shared by the client audio engine, mixer UI, and credits drawer.
 */

import type { Localized } from './i18n.ts'

export type AmbienceKey = 'rain' | 'storm' | 'cafe' | 'fire' | 'train' | 'vinyl' | 'brown'

export interface AmbienceCredit {
  title: string
  author: string
  editor?: string
  license: string | Localized
  licenseUrl: string
  sourceUrl: string
}

export interface AmbienceChannel {
  key: AmbienceKey
  label: Localized
  shortcut?: string
  /** Path to real audio loop under /ambience/, or null for Web Audio synthesis. */
  audioSrc: string | null
  defaultLevel: number
  /** Output gain ceiling so 100% sits naturally beneath lo-fi music. */
  gainScale: number
  credit: AmbienceCredit | null
}

export const AMBIENCE_CHANNELS: readonly AmbienceChannel[] = [
  {
    key: 'rain',
    label: { en: 'Rain', es: 'Lluvia' },
    shortcut: 'R',
    audioSrc: '/ambience/rain.m4a',
    defaultLevel: 0.5,
    gainScale: 0.65,
    credit: {
      title: 'Rain ambience',
      author: 'alex36917',
      editor: 'Porrumentzio',
      license: 'CC BY 4.0',
      licenseUrl: 'https://creativecommons.org/licenses/by/4.0/',
      sourceUrl: 'https://freesound.org/people/alex36917/sounds/524605/',
    },
  },
  {
    key: 'storm',
    label: { en: 'Storm', es: 'Tormenta' },
    audioSrc: '/ambience/storm.m4a',
    defaultLevel: 0.5,
    gainScale: 0.72,
    credit: {
      title: 'Thunderstorm',
      author: 'RHumphries',
      license: 'CC BY 3.0',
      licenseUrl: 'https://creativecommons.org/licenses/by/3.0/',
      sourceUrl: 'https://commons.wikimedia.org/wiki/File:Rhumphries_-_rbh-thunder-storm.ogg',
    },
  },
  {
    key: 'cafe',
    label: { en: 'Café', es: 'Café' },
    shortcut: 'C',
    audioSrc: '/ambience/cafe.m4a',
    defaultLevel: 0.45,
    gainScale: 0.6,
    credit: {
      title: 'Cafe ambiance',
      author: 'Marble_Toast',
      license: 'CC0 1.0',
      licenseUrl: 'https://creativecommons.org/publicdomain/zero/1.0/',
      sourceUrl: 'https://commons.wikimedia.org/wiki/File:Cafe_ambiance.ogg',
    },
  },
  {
    key: 'fire',
    label: { en: 'Fire', es: 'Hoguera' },
    shortcut: 'F',
    audioSrc: '/ambience/fire.m4a',
    defaultLevel: 0.45,
    gainScale: 0.62,
    credit: {
      title: 'Fireplace',
      author: 'ezwa',
      license: { en: 'Public domain', es: 'Dominio público' },
      licenseUrl: 'https://creativecommons.org/publicdomain/zero/1.0/',
      sourceUrl: 'https://soundbible.com/1543-Fireplace.html',
    },
  },
  {
    key: 'train',
    label: { en: 'Train', es: 'Tren' },
    audioSrc: '/ambience/train.m4a',
    defaultLevel: 0.45,
    gainScale: 0.56,
    credit: {
      title: 'Train ambience',
      author: 'SDLx',
      license: 'CC BY 3.0',
      licenseUrl: 'https://creativecommons.org/licenses/by/3.0/',
      sourceUrl: 'https://freesound.org/people/SDLx/sounds/259988/',
    },
  },
  {
    key: 'vinyl',
    label: { en: 'Vinyl', es: 'Vinilo' },
    shortcut: 'V',
    audioSrc: null,
    defaultLevel: 0.5,
    gainScale: 0.36,
    credit: null,
  },
  {
    key: 'brown',
    label: { en: 'Brown noise', es: 'Ruido marrón' },
    shortcut: 'B',
    audioSrc: null,
    defaultLevel: 0.45,
    gainScale: 0.55,
    credit: null,
  },
] as const

export const AMBIENCE_KEYS: readonly AmbienceKey[] = AMBIENCE_CHANNELS.map((c) => c.key)

export const AMBIENCE_BY_KEY: Record<AmbienceKey, AmbienceChannel> = Object.fromEntries(
  AMBIENCE_CHANNELS.map((c) => [c.key, c]),
) as Record<AmbienceKey, AmbienceChannel>

export const AMBIENCE_CREDITS: readonly (AmbienceCredit & { label: Localized })[] = AMBIENCE_CHANNELS.flatMap((c) =>
  c.credit ? [{ ...c.credit, label: c.label }] : [],
)
