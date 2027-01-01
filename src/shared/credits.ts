import type { PublicTrack } from './types.ts'

export interface ArtistCredit {
  name: string
  url?: string
}

const ARTIST_URLS: Readonly<Record<string, string>> = {
  'Purrple Cat': 'https://purrplecat.com',
  'Kevin MacLeod': 'https://incompetech.com',
  HoliznaCC0: 'https://holiznacc0.bandcamp.com',
  'Broke For Free': 'https://brokeforfree.bandcamp.com',
  'Jason Shaw': 'https://audionautix.com',
}

/**
 * Artists that must be credited because their license asks for it, the ones
 * with more tracks first. Derived from the catalog so a new artist can never
 * go on air without a credit.
 */
export const artistCredits = (tracks: readonly Pick<PublicTrack, 'artist' | 'license' | 'sourceUrl'>[]): ArtistCredit[] => {
  const byArtist = new Map<string, { count: number; url: string | undefined }>()
  for (const { artist, license, sourceUrl } of tracks) {
    if (!artist || !license) continue
    const entry = byArtist.get(artist)
    if (entry) entry.count++
    else byArtist.set(artist, { count: 1, url: ARTIST_URLS[artist] ?? sourceUrl })
  }
  return [...byArtist]
    .sort(([, a], [, b]) => b.count - a.count)
    .map(([name, { url }]) => (url === undefined ? { name } : { name, url }))
}
