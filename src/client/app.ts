import { tracks } from 'virtual:catalog'
import type { SceneId } from '../shared/scenes.ts'
import { readChannel, TRACK_PARAM } from '../shared/site.ts'
import { volumeToGain } from '../shared/volume.ts'
import { createLikes } from './likes.ts'
import { createAmbience } from './player/ambience.ts'
import { connectMediaSession } from './player/mediaSession.ts'
import { createRadio } from './player/radio.ts'
import { createPresence } from './presence.ts'
import { mountRadioApp } from './radio/RadioApp.ts'
import type { Stage } from './radio/stage.ts'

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
  // Before the radio reads the address, because it cleans it.
  const playOnMount = isMusicRequested()

  // Created once, outside the UI: view updates can never touch the <audio> elements or the Web Audio graph.
  const radio = createRadio(tracks)
  const likes = createLikes()
  const ambience = createAmbience(radio.audioElements)
  const presence = createPresence()
  // One volume for everything that sounds.
  const syncOutput = () => {
    const { volume, muted } = radio.state.get()
    ambience.setOutput(volumeToGain(volume), muted)
  }
  syncOutput()
  radio.state.subscribe(syncOutput)
  if (tracks.length > 0) connectMediaSession(radio)
  void radio.init()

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
    playOnMount,
  })
}
