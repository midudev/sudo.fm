import { StrictMode } from 'react'
import { createRoot, hydrateRoot } from 'react-dom/client'
import { tracks } from 'virtual:catalog'
import type { SceneId } from '../shared/scenes.ts'
import { CHANNEL_PARAM, TRACK_PARAM } from '../shared/site.ts'
import { volumeToGain } from '../shared/volume.ts'
import { createLikes } from './likes.ts'
import { createAmbience } from './player/ambience.ts'
import { connectMediaSession } from './player/mediaSession.ts'
import { createRadio } from './player/radio.ts'
import { RadioApp } from './radio/RadioApp.tsx'
import type { Stage } from './radio/stage.ts'

/**
 * Somebody already asked for music: picking a channel or a track in another
 * page of the site, or on the start screen before this code arrived.
 */
const isMusicRequested = (): boolean => {
  if (document.referrer.startsWith(`${window.location.origin}/`)) {
    // Browsers may count the click on the link as activity here, so only the links that ask for music do.
    const params = new URLSearchParams(window.location.search)
    return params.has(CHANNEL_PARAM) || params.has(TRACK_PARAM)
  }
  return navigator.userActivation?.hasBeenActive === true
}

export const startApp = ({ stage, scene, rain }: { stage: Stage; scene: SceneId; rain: number }) => {
  // Before the radio reads the address, because it cleans it.
  const playOnMount = isMusicRequested()

  // Created once, outside React: re-renders can never touch the <audio> elements or the Web Audio graph.
  const radio = createRadio(tracks)
  const likes = createLikes()
  const ambience = createAmbience(radio.audioElements)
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
  const app = (
    <StrictMode>
      <RadioApp
        radio={radio}
        likes={likes}
        ambience={ambience}
        stage={stage}
        initialScene={scene}
        initialRain={rain}
        playOnMount={playOnMount}
      />
    </StrictMode>
  )
  // The build leaves the start screen in the HTML (src/client/pages/HomeShell.tsx) and the app takes it over.
  if (root.hasChildNodes()) hydrateRoot(root, app)
  else createRoot(root).render(app)
}
