import type { Lang } from '../../shared/i18n.ts'
import { HOME_PATHS, trackUrl } from '../../shared/site.ts'
import type { PublicTrack } from '../../shared/types.ts'
import { formatTime } from '../lib/format.ts'
import { html, type Html } from './html.ts'

interface Props {
  tracks: readonly PublicTrack[]
  lang: Lang
  showArtist?: boolean
}

/** Every track opens the radio on it. `nofollow`: those links all lead to the home. */
export const renderTracks = ({ tracks, lang, showArtist = false }: Props): Html => html`
  <ul class="tracks">
    ${tracks.map(
      (track) => html`
        <li>
          <a href="${trackUrl(track.id, HOME_PATHS[lang])}" rel="nofollow">${track.title}</a>
          ${showArtist && track.artist ? html`<span>${track.artist}</span>` : null}
          <time datetime="PT${Math.round(track.duration)}S">${formatTime(track.duration)}</time>
        </li>
      `,
    )}
  </ul>
`
