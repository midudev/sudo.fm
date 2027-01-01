import { credits as artists } from 'virtual:catalog'
import { AMBIENCE_CREDITS } from '../../shared/ambience.ts'
import type { PublicTrack } from '../../shared/types.ts'
import { filterTracksByVibe, VIBES, type VibeId } from '../../shared/vibes.ts'
import { createScope, el, setPresenceAttr } from '../lib/dom.ts'
import { formatTime } from '../lib/format.ts'
import type { Likes } from '../likes.ts'
import type { Radio } from '../player/radio.ts'
import { heartIcon } from './icons.ts'

interface Options {
  radio: Radio
  likes: Likes
  onSelectVibe: (vibe: VibeId) => void
}

interface RowHandle {
  button: HTMLButtonElement
  time: HTMLSpanElement
  likedIcon: SVGSVGElement | null
}

const createLikedIcon = () =>
  heartIcon({ className: 'track-liked', role: 'img', 'aria-hidden': false, 'aria-label': 'Favorita' })

const setRowLiked = (row: RowHandle, liked: boolean) => {
  if (liked && !row.likedIcon) {
    row.likedIcon = createLikedIcon()
    row.button.insertBefore(row.likedIcon, row.time)
  } else if (!liked && row.likedIcon) {
    row.likedIcon.remove()
    row.likedIcon = null
  }
}

export const createTrackList = ({ radio, likes, onSelectVibe }: Options) => {
  const scope = createScope()
  const rowsById = new Map<string, RowHandle>()
  let activeTrackId: string | undefined

  const vibeButtons = VIBES.map((item) => ({
    id: item.id,
    button: el(
      'button',
      {
        type: 'button',
        className: 'choice',
        title: item.description,
        onClick: () => onSelectVibe(item.id),
      },
      item.label,
    ),
  }))

  const choices = el(
    'div',
    { className: 'choices', role: 'group', 'aria-label': 'Canal' },
    ...vibeButtons.map((item) => item.button),
  )

  const list = el('ul', { className: 'tracks' })

  const shareCurrent = async () => {
    const current = radio.state.get().track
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

  const shareButton = el('button', { type: 'button', className: 'text-btn', onClick: () => void shareCurrent() })

  const creditsParagraph = el(
    'p',
    null,
    'Música de ',
    ...artists.map((artist, index) =>
      el(
        'span',
        null,
        index === 0 ? '' : index === artists.length - 1 ? ' y ' : ', ',
        artist.url ? el('a', { href: artist.url, target: '_blank', rel: 'noreferrer' }, artist.name) : artist.name,
      ),
    ),
    ', con licencia ',
    el('a', { href: 'https://creativecommons.org/licenses/by/4.0/', target: '_blank', rel: 'noreferrer' }, 'CC BY 4.0'),
    '. En algunas pistas se ha igualado el volumen o recortado el silencio final. Ambiente: ',
    ...AMBIENCE_CREDITS.map((credit, index) =>
      el(
        'span',
        null,
        index > 0 ? ', ' : '',
        el('a', { href: credit.sourceUrl, target: '_blank', rel: 'noreferrer' }, `${credit.label} (${credit.author})`),
        ' ',
        el('a', { href: credit.licenseUrl, target: '_blank', rel: 'noreferrer' }, credit.license),
      ),
    ),
    '.',
  )

  const keysParagraph = el(
    'p',
    { className: 'panel-keys' },
    'Teclas: espacio pausa, ← → cambian de pista, ↑ ↓ suben y bajan el volumen, mayús + ↓ lo deja al mínimo y mayús + ↑ lo recupera, M silencia, L guarda, S cambia de escena, E activa el modo CRT.',
  )

  const footer = el('footer', { className: 'panel-note' }, creditsParagraph, keysParagraph)

  const buildRows = (tracks: readonly PublicTrack[]) => {
    rowsById.clear()
    const currentId = radio.state.get().track?.id
    const likedMap = likes.store.get().liked
    const fragment = document.createDocumentFragment()

    for (const track of tracks) {
      const liked = likedMap[track.id] === true
      const time = el('span', { className: 'track-time' }, formatTime(track.duration))
      const likedSvg = liked ? createLikedIcon() : null
      const button = el(
        'button',
        {
          type: 'button',
          className: 'track',
          onClick: () => radio.playTrack(track.id),
        },
        el('span', { className: 'track-title' }, track.title),
        likedSvg,
        time,
      )
      setPresenceAttr(button, 'aria-current', currentId === track.id)
      rowsById.set(track.id, { button, time, likedIcon: likedSvg })
      fragment.appendChild(el('li', { className: 'track-row' }, button))
    }

    activeTrackId = currentId
    list.replaceChildren(fragment)
  }

  scope.watch(
    radio.state,
    (s) => s.vibe,
    (vibe) => {
      for (const item of vibeButtons) {
        item.button.setAttribute('aria-pressed', String(vibe === item.id))
      }
      buildRows(filterTracksByVibe(radio.tracks, vibe))
    },
  )

  // There are hundreds: changing track only touches the two rows involved.
  scope.watch(
    radio.state,
    (s) => s.track,
    (current) => {
      const nextId = current?.id
      if (activeTrackId !== nextId) {
        if (activeTrackId) {
          const prev = rowsById.get(activeTrackId)
          if (prev) setPresenceAttr(prev.button, 'aria-current', false)
        }
        if (nextId) {
          const next = rowsById.get(nextId)
          if (next) setPresenceAttr(next.button, 'aria-current', true)
        }
        activeTrackId = nextId
      }

      if (current) {
        shareButton.textContent = `Copiar enlace de ${current.title}`
        if (!shareButton.isConnected) footer.insertBefore(shareButton, creditsParagraph)
      } else {
        shareButton.remove()
      }
    },
  )

  scope.watch(
    likes.store,
    (s) => s.liked,
    (likedMap) => {
      for (const [id, row] of rowsById) {
        setRowLiked(row, likedMap[id] === true)
      }
    },
  )

  return { nodes: [choices, list, footer] as const, dispose: scope.dispose }
}
