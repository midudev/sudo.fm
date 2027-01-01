declare module 'virtual:catalog' {
  import type { PublicTrack } from '../shared/types.ts'
  import type { ArtistCredit } from '../shared/credits.ts'
  export const tracks: PublicTrack[]
  export const credits: ArtistCredit[]
}
