import { trackUrl } from '../../shared/site.ts'
import type { PublicTrack } from '../../shared/types.ts'
import { formatTime } from '../lib/format.ts'

interface Props {
  tracks: readonly PublicTrack[]
  showArtist?: boolean
}

/** Every track opens the radio on it. `nofollow`: those links all lead to the home. */
export const Tracks = ({ tracks, showArtist = false }: Props) => (
  <ul className="tracks">
    {tracks.map((track) => (
      <li key={track.id}>
        <a href={trackUrl(track.id)} rel="nofollow">
          {track.title}
        </a>
        {showArtist && track.artist ? <span>{track.artist}</span> : null}
        <time dateTime={`PT${Math.round(track.duration)}S`}>{formatTime(track.duration)}</time>
      </li>
    ))}
  </ul>
)
