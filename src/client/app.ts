import { tracks } from 'virtual:catalog'
import type { SceneId } from '../shared/scenes.ts'
import { parseAtmosphereParams } from '../shared/share.ts'
import { readChannel, TRACK_PARAM } from '../shared/site.ts'
import { volumeToGain } from '../shared/volume.ts'
import { cacheFavoriteAudio, registerServiceWorker } from './lib/sw.ts'
import { createLikes } from './likes.ts'
import { createAmbience } from './player/ambience.ts'
import { createRadio } from './player/radio.ts'
import { createPresence } from './presence.ts'
import { mountRadioApp } from './radio/RadioApp.ts'
import type { Stage } from './radio/stage.ts'
import './styles/app.css'

/**
 * Somebody already asked for music: picking a channel or a track in another
 * page of the site, or on the start screen before this code arrived.
 */
const isMusicRequested = (): boolean => {
  if (document.referrer.startsWith(`${window.location.origin}/`)) {
    // Browsers may count the click on the link as activity here, so only the links that ask for music do.
    const params = new URLSearchParams(window.location.search)
    return readChannel(params) !== null || params.has(TRACK_PARAM)
  }
  return navigator.userActivation?.hasBeenActive === true
}

export const startApp = ({ stage, scene, rain }: { stage: Stage; scene: SceneId; rain: number }) => {
  // Read URL params before the radio cleans them.
  const initialParams = parseAtmosphereParams(new URLSearchParams(window.location.search))
  const playOnMount = isMusicRequested()

  // Created once, outside the UI: view updates can never touch the <audio> elements or the Web Audio graph.
  const likes = createLikes()
  const radio = createRadio(tracks, { getLikedIds: () => likes.store.get().liked })
  const ambience = createAmbience(radio.audioElements)
  const presence = createPresence()

  // One volume for everything that sounds.
  const syncOutput = () => {
    const { volume, muted } = radio.state.get()
    ambience.setOutput(volumeToGain(volume), muted)
  }
  syncOutput()
  radio.state.subscribe(syncOutput)
  void radio.init()

  // Offline PWA caching + proactive caching of favorite tracks.
  registerServiceWorker()
  const syncFavoriteCache = () => {
    const liked = likes.store.get().liked
    const urls = tracks.filter((t) => liked[t.id] === true).map((t) => t.src)
    cacheFavoriteAudio(urls)
  }
  likes.store.subscribe(syncFavoriteCache)
  if (typeof window.requestIdleCallback === 'function') {
    window.requestIdleCallback(syncFavoriteCache, { timeout: 8_000 })
  } else {
    window.setTimeout(syncFavoriteCache, 5_000)
  }

  const root = document.getElementById('root')!
  // The build leaves the start screen in the HTML (src/client/pages/HomeShell.ts) and mountRadioApp adopts it.
  mountRadioApp(root, {
    radio,
    likes,
    ambience,
    presence,
    stage,
    initialScene: scene,
    initialRain: rain,
    initialAmbience: initialParams.ambience,
    initialRoom: initialParams.room ?? null,
    playOnMount,
  })
}
