import { useCallback, useEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from 'react'
import { AMBIENCE_KEYS } from '../../shared/ambience.ts'
import { sceneForVibe } from '../../shared/sceneBag.ts'
import { getScene, nextScene, soundsFor, type SceneId } from '../../shared/scenes.ts'
import type { VibeId } from '../../shared/vibes.ts'
import { formatTime } from '../lib/format.ts'
import { local } from '../lib/storage.ts'
import { useStore } from '../lib/store.ts'
import type { Likes } from '../likes.ts'
import type { Ambience } from '../player/ambience.ts'
import type { Radio } from '../player/radio.ts'
import { FocusTimer } from './FocusTimer.tsx'
import { ListIcon, PlaceIcon, SoundsIcon, TimerIcon } from './icons.tsx'
import { Panel, type PanelId } from './Panel.tsx'
import { Player } from './Player.tsx'
import { ScenePicker } from './ScenePicker.tsx'
import { SoundMixer } from './SoundMixer.tsx'
import type { Stage } from './stage.ts'
import { Start } from './Start.tsx'
import { StartAbout } from './StartAbout.tsx'
import { TrackList } from './TrackList.tsx'
import { useFocusTimer } from './useFocusTimer.ts'
import { useQuiet } from './useQuiet.ts'
import { useShortcuts } from './useShortcuts.ts'
import { isCrtOn, rememberCrt, rememberScene, resolveSceneRain } from './visitScene.ts'

interface Props {
  radio: Radio
  likes: Likes
  ambience: Ambience
  /** Already drawing the scene of this visit. */
  stage: Stage
  initialScene: SceneId
  initialRain: number
  /** Somebody asked for music before the app was here. */
  playOnMount: boolean
}

const SCENE_SOUNDS_STORAGE = 'sceneSounds'
/** As long as the picture takes to change. */
const SCENE_SOUNDS_FADE_S = 2

const neverChanges = () => () => {}

/** False only while React takes over the HTML of the build, which knows nothing about this visit. */
const useHydrated = () => useSyncExternalStore(neverChanges, () => true, () => false)

const PANEL_LABELS: Record<PanelId, string> = {
  music: 'Pistas y canales',
  scene: 'Escenas',
  sounds: 'Efectos de sonido',
  focus: 'Enfoque',
}

export const RadioApp = ({ radio, likes, ambience, stage, initialScene, initialRain, playOnMount }: Props) => {
  const hydrated = useHydrated()
  const [visit, setVisit] = useState({ scene: initialScene, rain: initialRain })
  const [cleared, setCleared] = useState(false)
  const { scene } = visit
  const [crt, setCrt] = useState(isCrtOn)
  const [sceneSounds, setSceneSounds] = useState<boolean>(() => local.get<boolean>(SCENE_SOUNDS_STORAGE) ?? false)
  const [panel, setPanel] = useState<PanelId | null>(null)

  const started = useStore(radio.state, (s) => s.started)
  const playing = useStore(radio.state, (s) => s.status === 'playing')
  const trackId = useStore(radio.state, (s) => s.track?.id)
  const notice = useStore(radio.state, (s) => s.notice)
  const rain = useStore(ambience.state, (s) => s.rain)
  const storm = useStore(ambience.state, (s) => s.storm)
  const vinyl = useStore(ambience.state, (s) => s.vinyl)
  const soundsAvailable = useStore(ambience.state, (s) => s.supported)
  const soundsOn = useStore(ambience.state, (s) => AMBIENCE_KEYS.some((key) => s[key] > 0))

  const empty = radio.tracks.length === 0
  const quiet = useQuiet(playing && panel === null && notice === null, trackId)

  const onTimerComplete = useCallback(() => {
    ambience.playChime()
    radio.notify('Sesión terminada. Tómate un respiro.', 6000)
  }, [ambience, radio])
  const timer = useFocusTimer(onTimerComplete)

  const closePanel = useCallback(() => setPanel(null), [])
  const togglePanel = useCallback((id: PanelId) => setPanel((open) => (open === id ? null : id)), [])

  const selectScene = useCallback(
    (next: SceneId) => {
      if (next === scene) return
      setVisit({ scene: next, rain: resolveSceneRain(next) })
      setCleared(false)
      rememberScene(next)
    },
    [scene],
  )

  // Without permission to sound, the start screen stays and asks for the click.
  useEffect(() => {
    if (playOnMount) radio.play()
  }, [playOnMount, radio])

  // Switching off the sound of the rain also stops the rain you see.
  useEffect(() => {
    let before = ambience.state.get().rain
    return ambience.state.subscribe(() => {
      const now = ambience.state.get().rain
      if (before > 0 && now === 0) setCleared(true)
      before = now
    })
  }, [ambience])

  // A remembered choice waits for the music: nothing sounds on page load.
  useEffect(() => {
    if (sceneSounds && started) ambience.applyPreset(soundsFor(visit.scene, visit.rain), SCENE_SOUNDS_FADE_S)
  }, [ambience, sceneSounds, started, visit])

  const followScene = (follow: boolean) => {
    local.set(SCENE_SOUNDS_STORAGE, follow)
    setSceneSounds(follow)
    if (follow) ambience.applyPreset(soundsFor(scene, cleared ? 0 : visit.rain))
    else ambience.muteAll()
  }

  const toggleCrt = useCallback(() => {
    rememberCrt(!crt)
    setCrt(!crt)
  }, [crt])

  const shortcutActions = useMemo(
    () => ({
      ambience,
      toggleCrt,
      cycleScene: () => {
        const next = nextScene(scene)
        selectScene(next)
        radio.notify(getScene(next).label, 1800)
      },
      toggleTracks: () => togglePanel('music'),
    }),
    [ambience, radio, scene, selectScene, toggleCrt, togglePanel],
  )
  useShortcuts(radio, likes, shortcutActions)

  const selectVibe = (vibe: VibeId) => {
    radio.setVibe(vibe)
    const matched = sceneForVibe(vibe)
    if (matched) selectScene(matched)
  }

  // Picking a scene or a track needs the lights on.
  const waiting = !started && !empty && panel === null

  const visibleRain = Math.max(rain, cleared ? 0 : visit.rain)
  useEffect(() => stage.show(scene), [stage, scene])
  useEffect(() => stage.setWeather({ rain: visibleRain, storm, grain: vinyl }), [stage, visibleRain, storm, vinyl])
  useEffect(() => stage.setCrt(crt), [stage, crt])
  useEffect(() => stage.setWaiting(waiting), [stage, waiting])

  return (
    <div
      className="viewport"
      data-quiet={quiet || undefined}
      data-crt={crt || !hydrated || undefined}
      data-waiting={waiting || undefined}
    >
      {waiting ? null : <h1 className="sr-only">sudo.fm, radio lo-fi para estudiar y trabajar</h1>}
      <Start radio={radio} />

      <div className="hud">
        <div className="stage">
          <a className="brand" href="/">
            sudo.fm
          </a>

          {panel ? (
            <Panel label={PANEL_LABELS[panel]} onClose={closePanel}>
              {panel === 'music' ? <TrackList radio={radio} likes={likes} onSelectVibe={selectVibe} /> : null}
              {panel === 'scene' ? <ScenePicker scene={scene} onSelect={selectScene} /> : null}
              {panel === 'sounds' ? <SoundMixer ambience={ambience} followScene={sceneSounds} onFollowScene={followScene} /> : null}
              {panel === 'focus' ? <FocusTimer timer={timer} /> : null}
            </Panel>
          ) : null}
        </div>

        {empty ? (
          <p className="now-title">Fuera del aire</p>
        ) : waiting ? (
          <StartAbout trackCount={radio.tracks.length} />
        ) : (
          <Player radio={radio} likes={likes}>
            <Tool label={PANEL_LABELS.music} shortcut="T" open={panel === 'music'} onClick={() => togglePanel('music')}>
              <ListIcon />
            </Tool>
            <Tool label={PANEL_LABELS.scene} open={panel === 'scene'} onClick={() => togglePanel('scene')}>
              <PlaceIcon />
            </Tool>
            {soundsAvailable ? (
              <Tool
                label={PANEL_LABELS.sounds}
                open={panel === 'sounds'}
                on={soundsOn}
                onClick={() => togglePanel('sounds')}
              >
                <SoundsIcon />
              </Tool>
            ) : null}
            <Tool
              label={timer.running ? `Enfoque, quedan ${formatTime(timer.remaining)}` : 'Enfoque'}
              open={panel === 'focus'}
              onClick={() => togglePanel('focus')}
            >
              {timer.running ? <span className="tool-text">{formatTime(timer.remaining)}</span> : <TimerIcon />}
            </Tool>
            <button
              type="button"
              className="icon-btn crt-btn"
              aria-pressed={crt}
              aria-label="Modo CRT"
              aria-keyshortcuts="E"
              title={crt ? 'Quitar el modo CRT (E)' : 'Poner el modo CRT (E)'}
              onClick={toggleCrt}
            >
              CRT
            </button>
          </Player>
        )}
      </div>
    </div>
  )
}

interface ToolProps {
  label: string
  shortcut?: string
  open: boolean
  /** Something inside is running. */
  on?: boolean
  onClick: () => void
  children: ReactNode
}

/** A dock button that opens its page of the panel. */
const Tool = ({ label, shortcut, open, on = false, onClick, children }: ToolProps) => (
  <button
    type="button"
    className="icon-btn tool"
    data-on={on || undefined}
    aria-expanded={open}
    aria-label={label}
    aria-keyshortcuts={shortcut}
    title={shortcut ? `${label} (${shortcut})` : label}
    onClick={onClick}
  >
    {children}
  </button>
)
