import { credits as artists } from 'virtual:catalog'
import { AMBIENCE_CREDITS } from '../../shared/ambience.ts'
import { localize } from '../../shared/i18n.ts'
import type { PublicTrack } from '../../shared/types.ts'
import { filterTracksByVibe, VIBES, type ChannelFilter } from '../../shared/vibes.ts'
import { createScope, el, setPresenceAttr } from '../lib/dom.ts'
import { formatTime } from '../lib/format.ts'
import { lang, t } from '../lib/i18n.ts'
import type { Likes } from '../likes.ts'
import type { Radio } from '../player/radio.ts'
import { heartIcon } from './icons.ts'

interface Options {
  radio: Radio
  likes: Likes
  onSelectChannel: (channel: ChannelFilter) => void
  onShareAtmosphere: () => void
  onToggleLive: (live: boolean) => void
}

interface RowHandle {
  button: HTMLButtonElement
  time: HTMLSpanElement
  likedIcon: SVGSVGElement | null
}

const createLikedIcon = () =>
  heartIcon({ className: 'track-liked', role: 'img', 'aria-hidden': false, 'aria-label': t.favorite })

const setRowLiked = (row: RowHandle, liked: boolean) => {
  if (liked && !row.likedIcon) {
    row.likedIcon = createLikedIcon()
    row.button.insertBefore(row.likedIcon, row.time)
  } else if (!liked && row.likedIcon) {
    row.likedIcon.remove()
    row.likedIcon = null
  }
}

export const createTrackList = ({ radio, likes, onSelectChannel, onShareAtmosphere, onToggleLive }: Options) => {
  const scope = createScope()
  const rowsById = new Map<string, RowHandle>()
  let activeTrackId: string | undefined

  const channelButtons: { id: ChannelFilter; button: HTMLButtonElement }[] = [
    ...VIBES.map((item) => ({
      id: item.id as ChannelFilter,
      button: el(
        'button',
        {
          type: 'button',
          className: 'choice',
          title: item.description[lang],
          onClick: () => onSelectChannel(item.id),
        },
        item.label[lang],
      ),
    })),
    {
      id: 'favorites',
      button: el(
        'button',
        {
          type: 'button',
          className: 'choice',
          onClick: () => onSelectChannel('favorites'),
        },
        t.favorites,
      ),
    },
  ]

  const favButton = channelButtons.find((item) => item.id === 'favorites')!.button

  const choices = el(
    'div',
    { className: 'choices', role: 'group', 'aria-label': t.channel },
    ...channelButtons.map((item) => item.button),
  )

  const liveCheckbox = el('input', {
    type: 'checkbox',
    checked: radio.state.get().live,
    onChange: () => onToggleLive(liveCheckbox.checked),
  })
  const liveControl = el(
    'div',
    { className: 'panel-actions live-bar' },
    el('label', { className: 'check' }, liveCheckbox, t.liveBroadcast),
  )

  const emptyFavsEl = el('p', { className: 'panel-note favorites-empty' }, t.favoritesEmpty)
  const list = el('ul', { className: 'tracks' })

  const shareCurrent = async () => {
    const current = radio.state.get().track
    if (!current) return
    const url = radio.shareUrl(current.id)
    try {
      if (navigator.share && matchMedia('(pointer: coarse)').matches) {
        await navigator.share({ title: t.shareTitle(current.title), url })
        return
      }
      await navigator.clipboard.writeText(url)
      radio.notify(t.linkCopied)
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return
      radio.notify(url, 6000)
    }
  }

  const shareButton = el('button', { type: 'button', className: 'text-btn', onClick: () => void shareCurrent() })
  const atmosphereButton = el('button', { type: 'button', className: 'text-btn', onClick: onShareAtmosphere }, t.copyAtmosphere)

  const shareActions = el(
    'div',
    { className: 'panel-share-links' },
    atmosphereButton,
    el('a', { className: 'text-btn', href: '/obs', target: '_blank', rel: 'noreferrer' }, t.obsOverlay),
    el('a', { className: 'text-btn', href: '/embed', target: '_blank', rel: 'noreferrer' }, t.embedWidget),
  )

  const creditsParagraph = el(
    'p',
    null,
    t.musicBy,
    ...artists.map((artist, index) =>
      el(
        'span',
        null,
        index === 0 ? '' : index === artists.length - 1 ? t.lastArtist : ', ',
        artist.url ? el('a', { href: artist.url, target: '_blank', rel: 'noreferrer' }, artist.name) : artist.name,
      ),
    ),
    t.licensedUnder,
    el('a', { href: 'https://creativecommons.org/licenses/by/4.0/', target: '_blank', rel: 'noreferrer' }, 'CC BY 4.0'),
    t.editsAndAmbience,
    ...AMBIENCE_CREDITS.map((credit, index) =>
      el(
        'span',
        null,
        index > 0 ? ', ' : '',
        el('a', { href: credit.sourceUrl, target: '_blank', rel: 'noreferrer' }, `${credit.label[lang]} (${credit.author})`),
        ' ',
        el('a', { href: credit.licenseUrl, target: '_blank', rel: 'noreferrer' }, localize(credit.license, lang)),
      ),
    ),
    '.',
  )

  const keysParagraph = el('p', { className: 'panel-keys' }, t.keys)

  const footer = el('footer', { className: 'panel-note' }, shareActions, creditsParagraph, keysParagraph)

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

  const refreshList = () => {
    const channel = radio.state.get().channel
    const likedMap = likes.store.get().liked
    const favCount = Object.values(likedMap).filter(Boolean).length
    favButton.textContent = favCount > 0 ? `${t.favorites} (${favCount})` : t.favorites

    for (const item of channelButtons) {
      item.button.setAttribute('aria-pressed', String(channel === item.id))
    }

    if (channel === 'favorites') {
      const favTracks = radio.tracks.filter((track) => likedMap[track.id] === true)
      emptyFavsEl.style.display = favTracks.length === 0 ? 'block' : 'none'
      buildRows(favTracks)
    } else {
      emptyFavsEl.style.display = 'none'
      buildRows(filterTracksByVibe(radio.tracks, channel))
    }
  }

  scope.watch(radio.state, (s) => s.channel, refreshList)
  scope.watch(
    radio.state,
    (s) => s.live,
    (live) => {
      liveCheckbox.checked = live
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
        shareButton.textContent = t.copyLinkOf(current.title)
        if (!shareButton.isConnected) footer.insertBefore(shareButton, shareActions)
      } else {
        shareButton.remove()
      }
    },
  )

  scope.watch(
    likes.store,
    (s) => s.liked,
    (likedMap) => {
      if (radio.state.get().channel === 'favorites') {
        refreshList()
        return
      }
      const favCount = Object.values(likedMap).filter(Boolean).length
      favButton.textContent = favCount > 0 ? `${t.favorites} (${favCount})` : t.favorites
      for (const [id, row] of rowsById) {
        setRowLiked(row, likedMap[id] === true)
      }
    },
  )

  return { nodes: [choices, liveControl, emptyFavsEl, list, footer] as const, dispose: scope.dispose }
}
