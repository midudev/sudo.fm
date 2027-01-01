import { memo, useMemo } from 'react'
import { credits as artists } from 'virtual:catalog'
import { AMBIENCE_CREDITS } from '../../shared/ambience.ts'
import { filterTracksByVibe, VIBES, type VibeId } from '../../shared/vibes.ts'
import { formatTime } from '../lib/format.ts'
import { useStore } from '../lib/store.ts'
import type { Likes } from '../likes.ts'
import type { Radio } from '../player/radio.ts'
import type { PublicTrack } from '../../shared/types.ts'
import { HeartIcon } from './icons.tsx'

interface Props {
  radio: Radio
  likes: Likes
  onSelectVibe: (vibe: VibeId) => void
}

interface RowProps {
  track: PublicTrack
  current: boolean
  liked: boolean
  onPlay: (trackId: string) => void
}

/** There are hundreds: changing track only touches the two rows involved. */
const TrackRow = memo(({ track, current, liked, onPlay }: RowProps) => (
  <li className="track-row">
    <button type="button" className="track" aria-current={current || undefined} onClick={() => onPlay(track.id)}>
      <span className="track-title">{track.title}</span>
      {liked ? <HeartIcon className="track-liked" role="img" aria-hidden={false} aria-label="Favorita" /> : null}
      <span className="track-time">{formatTime(track.duration)}</span>
    </button>
  </li>
))

export const TrackList = ({ radio, likes, onSelectVibe }: Props) => {
  const current = useStore(radio.state, (s) => s.track)
  const vibe = useStore(radio.state, (s) => s.vibe)
  const liked = useStore(likes.store, (s) => s.liked)
  const tracks = useMemo(() => filterTracksByVibe(radio.tracks, vibe), [radio, vibe])

  const shareCurrent = async () => {
    if (!current) return
    const url = radio.shareUrl(current.id)
    try {
      if (navigator.share && matchMedia('(pointer: coarse)').matches) {
        await navigator.share({ title: `${current.title} en sudo.fm`, url })
        return
      }
      await navigator.clipboard.writeText(url)
      radio.notify('Enlace copiado')
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return
      radio.notify(url, 6000)
    }
  }

  return (
    <>
      <div className="choices" role="group" aria-label="Canal">
        {VIBES.map((item) => (
          <button
            key={item.id}
            type="button"
            className="choice"
            aria-pressed={vibe === item.id}
            title={item.description}
            onClick={() => onSelectVibe(item.id)}
          >
            {item.label}
          </button>
        ))}
      </div>

      <ul className="tracks">
        {tracks.map((track) => (
          <TrackRow
            key={track.id}
            track={track}
            current={current?.id === track.id}
            liked={liked[track.id] === true}
            onPlay={radio.playTrack}
          />
        ))}
      </ul>

      <footer className="panel-note">
        {current ? (
          <button type="button" className="text-btn" onClick={shareCurrent}>
            Copiar enlace de {current.title}
          </button>
        ) : null}
        <p>
          Música de{' '}
          {artists.map((artist, index) => (
            <span key={artist.name}>
              {index === 0 ? '' : index === artists.length - 1 ? ' y ' : ', '}
              {artist.url ? (
                <a href={artist.url} target="_blank" rel="noreferrer">
                  {artist.name}
                </a>
              ) : (
                artist.name
              )}
            </span>
          ))}
          , con licencia{' '}
          <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">
            CC BY 4.0
          </a>
          . En algunas pistas se ha igualado el volumen o recortado el silencio final. Ambiente:{' '}
          {AMBIENCE_CREDITS.map((credit, index) => (
            <span key={credit.sourceUrl}>
              {index > 0 ? ', ' : ''}
              <a href={credit.sourceUrl} target="_blank" rel="noreferrer">
                {credit.label} ({credit.author})
              </a>{' '}
              <a href={credit.licenseUrl} target="_blank" rel="noreferrer">
                {credit.license}
              </a>
            </span>
          ))}
          .
        </p>
        <p className="panel-keys">
          Teclas: espacio pausa, ← → cambian de pista, ↑ ↓ suben y bajan el volumen, mayús + ↓ lo deja al mínimo y mayús + ↑ lo recupera, M silencia, L guarda, S cambia de escena, E activa el modo CRT.
        </p>
      </footer>
    </>
  )
}
