import { AMBIENCE_KEYS } from '../../shared/ambience.ts'
import { parseLang } from '../../shared/i18n.ts'
import { formatOnlineCount, spokenOnlineCount } from '../../shared/presence.ts'
import { sceneForVibe } from '../../shared/sceneBag.ts'
import { getScene, nextScene, soundsFor, type SceneId } from '../../shared/scenes.ts'
import type { VibeId } from '../../shared/vibes.ts'
import { createScope, el, setTip, type Child, type Cleanup } from '../lib/dom.ts'
import { formatTime } from '../lib/format.ts'
import { lang, rememberLang, t } from '../lib/i18n.ts'
import { local } from '../lib/storage.ts'
import type { Likes } from '../likes.ts'
import type { Ambience } from '../player/ambience.ts'
import type { Radio } from '../player/radio.ts'
import type { Presence } from '../presence.ts'
import { createFocusTimer, createFocusTimerView } from './FocusTimer.ts'
import { listIcon, placeIcon, soundsIcon, timerIcon } from './icons.ts'
import { createPanel, type PanelHandle, type PanelId } from './Panel.ts'
import { createPlayer } from './Player.ts'
import { createQuiet } from './quiet.ts'
import { createScenePicker } from './ScenePicker.ts'
import { bindShortcuts } from './shortcuts.ts'
import { createSoundMixer } from './SoundMixer.ts'
import type { Stage } from './stage.ts'
import { mountStart } from './Start.ts'
import { createStartAbout } from './StartAbout.ts'
import { createTrackList } from './TrackList.ts'
import { isCrtOn, rememberCrt, rememberScene, resolveSceneRain } from './visitScene.ts'

export interface RadioAppOptions {
  radio: Radio
  likes: Likes
  ambience: Ambience
  presence: Presence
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

const PANEL_LABELS: Record<PanelId, string> = {
  music: t.tracksAndChannels,
  scene: t.scenes,
  sounds: t.soundEffects,
  focus: t.focus,
}

interface ToolOptions {
  label: string
  shortcut?: string
  onClick: () => void
  content: Child
}

/** A dock button that opens its page of the panel. */
const createToolButton = ({ label, shortcut, onClick, content }: ToolOptions): HTMLButtonElement => {
  const button = el(
    'button',
    {
      type: 'button',
      className: 'icon-btn tool',
      'aria-expanded': false,
      'aria-label': label,
      'aria-keyshortcuts': shortcut,
      onClick,
    },
    content,
  )
  setTip(button, label, shortcut)
  return button
}

export const mountRadioApp = (
  root: HTMLElement,
  { radio, likes, ambience, presence, stage, initialScene, initialRain, playOnMount }: RadioAppOptions,
): Cleanup => {
  const scope = createScope()
  const empty = radio.tracks.length === 0

  let visit = { scene: initialScene, rain: initialRain }
  let cleared = false
  let crt = isCrtOn()
  let sceneSounds = local.get<boolean>(SCENE_SOUNDS_STORAGE) ?? false
  let panelId: PanelId | null = null
  let panelHandle: PanelHandle | null = null
  let activeScenePicker: ReturnType<typeof createScenePicker> | null = null
  let activeSoundMixer: ReturnType<typeof createSoundMixer> | null = null

  // Adopt the prerendered HomeShell when present so the first screen is never discarded.
  const existingViewport = !empty ? root.querySelector<HTMLDivElement>(':scope > .viewport') : null
  let viewport: HTMLDivElement
  let hud: HTMLDivElement
  let stageEl: HTMLDivElement
  let start: ReturnType<typeof mountStart>
  let aboutEl: HTMLDivElement | null = null

  if (existingViewport) {
    viewport = existingViewport
    hud = viewport.querySelector<HTMLDivElement>(':scope > .hud')!
    stageEl = hud.querySelector<HTMLDivElement>(':scope > .stage')!
    aboutEl = hud.querySelector<HTMLDivElement>(':scope > .about')
    start = mountStart(radio, viewport.querySelector<HTMLButtonElement>(':scope > .start'))
  } else {
    start = mountStart(radio)
    stageEl = el('div', { className: 'stage' }, el('a', { className: 'brand', href: '/' }, 'sudo.fm'))
    hud = el('div', { className: 'hud' }, stageEl)
    viewport = el('div', { className: 'viewport' }, start.element, hud)
    root.replaceChildren(viewport)
  }
  scope.add(start.dispose)

  const brand = stageEl.querySelector<HTMLElement>('.brand')!
  stage.setSign('logo', brand, brand.textContent)

  // The whole screen plays, so the light follows the pointer all over it. A finger only says where it starts.
  scope.on(start.element, 'pointermove', stage.point)
  scope.on(start.element, 'pointerdown', stage.point)
  scope.on(start.element, 'pointerleave', () => stage.point(null))

  // The links to the other languages of the start screen.
  scope.on(root, 'click', ({ target }) => {
    const chosen = target instanceof Element ? parseLang(target.closest('a')?.hreflang) : null
    if (chosen) rememberLang(chosen)
  })

  const onlineEl = el('p', { className: 'online', 'aria-hidden': true })
  stageEl.appendChild(onlineEl)
  scope.watch(
    presence.state,
    (s) => s.count,
    (count) => {
      const visible = count !== null && count > 0
      const text = visible ? formatOnlineCount(count, lang) : null
      // The scene draws it. The dot is its lamp.
      stage.setSign('online', onlineEl, text && `• ${text}`)
      if (visible) {
        onlineEl.removeAttribute('aria-hidden')
        onlineEl.setAttribute('aria-label', spokenOnlineCount(count, lang))
        onlineEl.textContent = text
      } else {
        onlineEl.setAttribute('aria-hidden', 'true')
        onlineEl.removeAttribute('aria-label')
      }
    },
  )

  const srHeading = el('h1', { className: 'sr-only' }, `sudo.fm · ${t.tagline}`)
  const offAir = el('p', { className: 'now-title' }, t.offAir)

  const timer = createFocusTimer(() => {
    ambience.playChime()
    radio.notify(t.sessionDone, 6000)
  })
  scope.add(timer.dispose)

  const quiet = createQuiet((isQuiet) => {
    viewport.toggleAttribute('data-quiet', isQuiet)
    stage.setQuiet(isQuiet)
  })
  scope.add(quiet.dispose)

  // ── Dock tool buttons ──
  const musicTool = createToolButton({
    label: PANEL_LABELS.music,
    shortcut: 'T',
    onClick: () => togglePanel('music'),
    content: listIcon(),
  })
  const sceneTool = createToolButton({
    label: PANEL_LABELS.scene,
    onClick: () => togglePanel('scene'),
    content: placeIcon(),
  })
  const soundsTool = createToolButton({
    label: PANEL_LABELS.sounds,
    onClick: () => togglePanel('sounds'),
    content: soundsIcon(),
  })
  const focusTool = createToolButton({
    label: PANEL_LABELS.focus,
    onClick: () => togglePanel('focus'),
    content: timerIcon(),
  })
  const crtTool = el(
    'button',
    {
      type: 'button',
      className: 'icon-btn crt-btn',
      'aria-label': t.crtMode,
      'aria-keyshortcuts': 'E',
      onClick: () => toggleCrt(),
    },
    'CRT',
  )

  const panelTools: Record<PanelId, HTMLButtonElement> = {
    music: musicTool,
    scene: sceneTool,
    sounds: soundsTool,
    focus: focusTool,
  }

  const syncCrt = () => {
    viewport.toggleAttribute('data-crt', crt)
    stage.setCrt(crt)
    crtTool.setAttribute('aria-pressed', String(crt))
    setTip(crtTool, crt ? t.crtOff : t.crtOn, 'E')
  }

  const syncWeather = () => {
    const { rain, storm, vinyl } = ambience.state.get()
    const visibleRain = Math.max(rain, cleared ? 0 : visit.rain)
    stage.setWeather({ rain: visibleRain, storm, grain: vinyl })
  }

  const applySceneSoundsIfActive = () => {
    if (sceneSounds && radio.state.get().started) {
      ambience.applyPreset(soundsFor(visit.scene, visit.rain), SCENE_SOUNDS_FADE_S)
    }
  }

  const syncQuiet = () => {
    const { status, notice } = radio.state.get()
    quiet.setEnabled(status === 'playing' && panelId === null && notice === null)
  }

  // ── Bottom slot of HUD: off air / StartAbout / Player ──
  let bottomMode: 'empty' | 'waiting' | 'player' | null = null
  let playerHandle: ReturnType<typeof createPlayer> | null = null

  const getExtraTools = () => {
    const tools: HTMLElement[] = [musicTool, sceneTool]
    if (ambience.state.get().supported) tools.push(soundsTool)
    tools.push(focusTool, crtTool)
    return tools
  }

  const syncWaitingAndBottom = () => {
    const started = radio.state.get().started
    // Picking a scene or a track needs the lights on.
    const waiting = !started && !empty && panelId === null

    viewport.toggleAttribute('data-waiting', waiting)
    stage.setWaiting(waiting)

    if (waiting) {
      srHeading.remove()
    } else if (!srHeading.isConnected) {
      viewport.insertBefore(srHeading, start.element)
    }

    const nextMode = empty ? 'empty' : waiting ? 'waiting' : 'player'
    if (nextMode === bottomMode) return
    bottomMode = nextMode

    if (playerHandle) {
      playerHandle.dispose()
      playerHandle.element.remove()
      playerHandle = null
    }
    if (nextMode === 'empty') {
      aboutEl?.remove()
      hud.appendChild(offAir)
    } else if (nextMode === 'waiting') {
      offAir.remove()
      aboutEl ??= createStartAbout(radio.tracks.length)
      if (aboutEl.parentElement !== hud) hud.appendChild(aboutEl)
    } else {
      aboutEl?.remove()
      offAir.remove()
      playerHandle = createPlayer({ radio, likes, extraTools: getExtraTools() })
      hud.appendChild(playerHandle.element)
    }
  }

  // ── Actions ──
  const selectScene = (next: SceneId) => {
    if (next === visit.scene) return
    visit = { scene: next, rain: resolveSceneRain(next) }
    cleared = false
    rememberScene(next)
    stage.show(next)
    syncWeather()
    activeScenePicker?.setScene(next)
    applySceneSoundsIfActive()
  }

  const selectVibe = (vibe: VibeId) => {
    radio.setVibe(vibe)
    const matched = sceneForVibe(vibe)
    if (matched) selectScene(matched)
  }

  const followScene = (follow: boolean) => {
    local.set(SCENE_SOUNDS_STORAGE, follow)
    sceneSounds = follow
    activeSoundMixer?.setFollowScene(follow)
    if (follow) ambience.applyPreset(soundsFor(visit.scene, cleared ? 0 : visit.rain))
    else ambience.muteAll()
  }

  const toggleCrt = () => {
    crt = !crt
    rememberCrt(crt)
    syncCrt()
  }

  const closePanel = () => {
    if (panelId === null) return
    panelTools[panelId].setAttribute('aria-expanded', 'false')
    panelId = null
    activeScenePicker = null
    activeSoundMixer = null
    panelHandle?.dispose()
    panelHandle = null
    syncWaitingAndBottom()
    syncQuiet()
  }

  const openPanel = (id: PanelId) => {
    if (panelId !== null) panelTools[panelId].setAttribute('aria-expanded', 'false')
    panelId = id
    panelTools[id].setAttribute('aria-expanded', 'true')

    const label = PANEL_LABELS[id]
    const newlyOpened = panelHandle === null
    if (!panelHandle) {
      panelHandle = createPanel(label, closePanel)
    }

    activeScenePicker = null
    activeSoundMixer = null

    if (id === 'music') {
      const view = createTrackList({ radio, likes, onSelectVibe: selectVibe })
      panelHandle.setContent(label, view.nodes, view.dispose)
    } else if (id === 'scene') {
      const view = createScenePicker({ scene: visit.scene, onSelect: selectScene })
      activeScenePicker = view
      panelHandle.setContent(label, [view.element], view.dispose)
    } else if (id === 'sounds') {
      const view = createSoundMixer({ ambience, followScene: sceneSounds, onFollowScene: followScene })
      activeSoundMixer = view
      panelHandle.setContent(label, view.nodes, view.dispose)
    } else {
      const view = createFocusTimerView(timer)
      panelHandle.setContent(label, [view.element], view.dispose)
    }

    if (newlyOpened) {
      stageEl.appendChild(panelHandle.element)
      panelHandle.focus()
    }

    syncWaitingAndBottom()
    syncQuiet()
  }

  const togglePanel = (id: PanelId) => {
    if (panelId === id) closePanel()
    else openPanel(id)
  }

  // ── Reactive wiring ──
  syncCrt()
  stage.show(visit.scene)

  // Switching off the sound of the rain also stops the rain you see.
  let previousRain = ambience.state.get().rain
  scope.add(
    ambience.state.subscribe(() => {
      const now = ambience.state.get().rain
      if (previousRain > 0 && now === 0) {
        cleared = true
        syncWeather()
      }
      previousRain = now
    }),
  )

  scope.watch(ambience.state, (s) => s.rain, syncWeather)
  scope.watch(ambience.state, (s) => s.storm, syncWeather)
  scope.watch(ambience.state, (s) => s.vinyl, syncWeather)

  scope.watch(
    ambience.state,
    (s) => AMBIENCE_KEYS.some((key) => s[key] > 0),
    (on) => {
      soundsTool.toggleAttribute('data-on', on)
    },
  )

  scope.watch(
    ambience.state,
    (s) => s.supported,
    (supported) => {
      if (!playerHandle) return
      if (supported && !soundsTool.isConnected) {
        focusTool.parentElement?.insertBefore(soundsTool, focusTool)
      } else if (!supported) {
        soundsTool.remove()
      }
    },
  )

  let showingTimerText: boolean | null = null
  const timerTextEl = el('span', { className: 'tool-text' })
  scope.watch(
    timer.state,
    (s) => s,
    ({ running, remaining }) => {
      const label = running ? t.focusLeft(formatTime(remaining)) : t.focus
      focusTool.setAttribute('aria-label', label)
      setTip(focusTool, label)
      if (running) {
        timerTextEl.textContent = formatTime(remaining)
        if (showingTimerText !== true) {
          showingTimerText = true
          focusTool.replaceChildren(timerTextEl)
        }
      } else if (showingTimerText !== false) {
        showingTimerText = false
        focusTool.replaceChildren(timerIcon())
      }
    },
  )

  scope.watch(
    radio.state,
    (s) => s.started,
    (started) => {
      syncWaitingAndBottom()
      if (started) applySceneSoundsIfActive()
    },
  )
  scope.watch(radio.state, (s) => s.status === 'playing', syncQuiet)
  scope.watch(radio.state, (s) => s.notice === null, syncQuiet)
  scope.watch(
    radio.state,
    (s) => s.track?.id,
    () => quiet.wake(),
  )

  scope.add(
    bindShortcuts(radio, likes, {
      ambience,
      toggleCrt,
      cycleScene: () => {
        const next = nextScene(visit.scene)
        selectScene(next)
        radio.notify(getScene(next).label[lang], 1800)
      },
      toggleTracks: () => togglePanel('music'),
    }),
  )

  scope.add(() => {
    panelHandle?.dispose()
    panelHandle = null
    playerHandle?.dispose()
    playerHandle = null
  })

  // Without permission to sound, the start screen stays and asks for the click.
  if (playOnMount) void radio.play()

  return scope.dispose
}
