import { AMBIENCE_KEYS, type AmbienceKey } from '../../shared/ambience.ts'
import { DEFAULT_LANG, LOCALES, parseLang } from '../../shared/i18n.ts'
import { formatOnlineCount } from '../../shared/presence.ts'
import { generateRoomId } from '../../shared/room.ts'
import { sceneForVibe } from '../../shared/sceneBag.ts'
import { nextScene, type SceneId } from '../../shared/sceneIds.ts'
import { buildAtmosphereUrl, ROOM_PARAM } from '../../shared/share.ts'
import { HOME_PATHS } from '../../shared/site.ts'
import { sceneForBreak, sceneForHour } from '../../shared/timeScene.ts'
import type { ChannelFilter } from '../../shared/vibes.ts'
import { createScope, el, setTip, type Child, type Cleanup } from '../lib/dom.ts'
import { formatTime } from '../lib/format.ts'
import { lang, rememberLang, t } from '../lib/i18n.ts'
import { local } from '../lib/storage.ts'
import type { Likes } from '../likes.ts'
import type { Ambience } from '../player/ambience.ts'
import { connectMediaSession } from '../player/mediaSession.ts'
import type { Radio } from '../player/radio.ts'
import type { Presence } from '../presence.ts'
import { createFocusTimer } from './FocusTimer.ts'
import { listIcon, pipIcon, placeIcon, soundsIcon, timerIcon } from './icons.ts'
import { createPanel, type PanelHandle, type PanelId } from './Panel.ts'
import type { createPipController } from './pip.ts'
import { createPlayer } from './Player.ts'
import { createQuiet } from './quiet.ts'
import { createRoomClient } from './roomClient.ts'
import type { createScenePicker } from './ScenePicker.ts'
import { bindShortcuts } from './shortcuts.ts'
import type { createSoundMixer } from './SoundMixer.ts'
import type { Stage } from './stage.ts'
import { mountStart } from './Start.ts'
import { createStartAbout } from './StartAbout.ts'
import { isCrtOn, rememberCrt, rememberScene, resolveSceneRain } from './visitScene.ts'

const supportsDocumentPip = (): boolean => {
  const api = (window as Window & { documentPictureInPicture?: { requestWindow?: unknown } }).documentPictureInPicture
  return typeof api?.requestWindow === 'function'
}

export interface RadioAppOptions {
  radio: Radio
  likes: Likes
  ambience: Ambience
  presence: Presence
  /** Already drawing the scene of this visit. */
  stage: Stage
  initialScene: SceneId
  initialRain: number
  /** Ambient levels parsed from a shared atmosphere link. */
  initialAmbience?: Partial<Record<AmbienceKey, number>>
  /** Ephemeral Focus Room code parsed from `?room=`. */
  initialRoom?: string | null
  /** Somebody asked for music before the app was here. */
  playOnMount: boolean
}

const SCENE_SOUNDS_STORAGE = 'sceneSounds'
const FOLLOW_TIME_STORAGE = 'followTime'
/** As long as the picture takes to change. */
const SCENE_SOUNDS_FADE_S = 2
const TIME_CHECK_MS = 60_000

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
  {
    radio,
    likes,
    ambience,
    presence,
    stage,
    initialScene,
    initialRain,
    initialAmbience = {},
    initialRoom = null,
    playOnMount,
  }: RadioAppOptions,
): Cleanup => {
  const scope = createScope()
  const empty = radio.tracks.length === 0

  let visit = { scene: initialScene, rain: initialRain }
  let cleared = false
  let crt = isCrtOn()
  let sceneSounds = local.get<boolean>(SCENE_SOUNDS_STORAGE) ?? false
  let followTime = local.get<boolean>(FOLLOW_TIME_STORAGE) ?? false
  let sceneBeforeBreak: SceneId | null = null
  let pendingSharedAmbience: Partial<Record<AmbienceKey, number>> | null =
    Object.keys(initialAmbience).length > 0 ? initialAmbience : null
  let panelId: PanelId | null = null
  let panelHandle: PanelHandle | null = null
  let panelToken = 0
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
    stageEl = el('div', { className: 'stage' }, el('a', { className: 'brand', href: lang === DEFAULT_LANG ? '/' : HOME_PATHS[lang] }, 'sudo.fm'))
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

  const room = createRoomClient()
  scope.add(room.dispose)

  const syncOnlineSign = () => {
    const roomState = room.state.get()
    if (roomState.room) {
      const text = `${roomState.room} · ${Math.max(1, roomState.count)}`
      stage.setSign('online', onlineEl, `• ${text}`)
      onlineEl.removeAttribute('aria-hidden')
      onlineEl.setAttribute('aria-label', t.roomMembers(Math.max(1, roomState.count)))
      onlineEl.textContent = text
      return
    }
    const count = presence.state.get().count
    const visible = count !== null && count > 0
    const text = visible ? formatOnlineCount(count, lang) : null
    // The scene draws it. The dot is its lamp.
    stage.setSign('online', onlineEl, text && `• ${text}`)
    if (visible) {
      onlineEl.removeAttribute('aria-hidden')
      onlineEl.setAttribute('aria-label', t.visitorsOnline(count, count.toLocaleString(LOCALES[lang])))
      onlineEl.textContent = text
    } else {
      onlineEl.setAttribute('aria-hidden', 'true')
      onlineEl.removeAttribute('aria-label')
    }
  }
  scope.add(presence.state.subscribe(syncOnlineSign))
  scope.add(room.state.subscribe(syncOnlineSign))
  syncOnlineSign()

  const srHeading = el('h1', { className: 'sr-only' }, `sudo.fm · ${t.tagline}`)
  const offAir = el('p', { className: 'now-title' }, t.offAir)

  let scenesMetaPromise: Promise<typeof import('../../shared/scenes.ts')> | null = null
  const loadScenesMeta = () => (scenesMetaPromise ??= import('../../shared/scenes.ts'))

  const syncSceneLabel = (id: SceneId) => {
    void loadScenesMeta().then(({ getScene }) => {
      if (visit.scene === id) stage.setLabel(getScene(id).subtitle[lang])
    })
  }

  const selectScene = (next: SceneId, { manual = true } = {}) => {
    if (next === visit.scene) return
    visit = { scene: next, rain: resolveSceneRain(next) }
    cleared = false
    if (manual) rememberScene(next)
    stage.show(next)
    syncSceneLabel(next)
    syncWeather()
    activeScenePicker?.setScene(next)
    applySceneSoundsIfActive()
  }

  let syncingFromRoom = false

  const timer = createFocusTimer(
    ({ completedFocus, nextPhase, pauseOnEnd }) => {
      ambience.playChime()
      if (pauseOnEnd) radio.pause()
      radio.notify(completedFocus ? t.sessionDone : t.breakDone, 6000)

      // Shift gently to a cozy break scene during breaks when time-of-day mode is on.
      if (followTime) {
        if (nextPhase === 'break') {
          sceneBeforeBreak = visit.scene
          selectScene(sceneForBreak(visit.scene, Date.now()), { manual: false })
        } else if (sceneBeforeBreak) {
          const restore = sceneBeforeBreak
          sceneBeforeBreak = null
          selectScene(restore, { manual: false })
        }
      }
    },
    (roomTimer) => {
      if (!syncingFromRoom && room.state.get().room) {
        room.sendTimer(roomTimer)
      }
    },
  )
  scope.add(timer.dispose)

  if (radio.tracks.length > 0) {
    scope.add(connectMediaSession(radio, timer))
  }

  let pip: ReturnType<typeof createPipController> | null = null
  let pipModule: typeof import('./pip.ts') | null = null
  const preloadPip = () => {
    if (!pipModule) void import('./pip.ts').then((mod) => { pipModule = mod })
  }
  const togglePip = async () => {
    if (!pip) {
      const mod = pipModule ?? (await import('./pip.ts'))
      pipModule = mod
      pip = mod.createPipController({ radio, likes, stage, timer })
      scope.add(pip.dispose)
      scope.watch(
        pip.state,
        (s) => s.open,
        (open) => {
          pipTool?.setAttribute('aria-pressed', String(open))
          if (pipTool) setTip(pipTool, open ? t.pipOff : t.pipOn)
        },
      )
    }
    pip.toggle()
  }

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
  const pipTool = supportsDocumentPip()
    ? el(
        'button',
        {
          type: 'button',
          className: 'icon-btn tool',
          'aria-label': t.pipMode,
          'aria-pressed': false,
          onClick: () => void togglePip(),
        },
        pipIcon(),
      )
    : null
  if (pipTool) {
    setTip(pipTool, t.pipOn)
    scope.on(pipTool, 'pointerenter', preloadPip, { once: true })
    scope.on(pipTool, 'focus', preloadPip, { once: true })
  }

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
    if (!sceneSounds || !radio.state.get().started) return
    const target = visit
    void loadScenesMeta().then(({ soundsFor }) => {
      if (sceneSounds && radio.state.get().started && visit.scene === target.scene) {
        ambience.applyPreset(soundsFor(target.scene, target.rain), SCENE_SOUNDS_FADE_S)
      }
    })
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
    tools.push(focusTool)
    if (pipTool) tools.push(pipTool)
    tools.push(crtTool)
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
  const copyText = async (text: string, notice: string) => {
    try {
      await navigator.clipboard.writeText(text)
      radio.notify(notice)
    } catch {
      radio.notify(text, 6000)
    }
  }

  const shareAtmosphere = () => {
    const radioState = radio.state.get()
    const levels = ambience.state.get()
    const ambienceMix: Partial<Record<AmbienceKey, number>> = {}
    for (const key of AMBIENCE_KEYS) {
      if (levels[key] > 0) ambienceMix[key] = levels[key]
    }
    const relative = buildAtmosphereUrl({
      track: radioState.live ? null : radioState.track?.id,
      vibe: radioState.vibe,
      scene: visit.scene,
      crt,
      live: radioState.live,
      room: room.state.get().room,
      ambience: ambienceMix,
    })
    const url = `${window.location.origin}${relative}`
    if (navigator.share && matchMedia('(pointer: coarse)').matches) {
      void navigator.share({ title: 'sudo.fm', url }).catch(() => {})
      return
    }
    void copyText(url, t.atmosphereCopied)
  }

  const savePostcard = () => {
    const frame = stage.snapshot()
    if (!frame) return
    const track = radio.state.get().track
    const sceneId = visit.scene
    void Promise.all([import('./postcard.ts'), loadScenesMeta()])
      .then(([{ exportPostcard }, { getScene }]) =>
        exportPostcard({
          frame,
          sceneId,
          sceneLabel: getScene(sceneId).label[lang],
          trackTitle: track?.title,
          trackArtist: track?.artist,
        }),
      )
      .then((ok) => {
        if (ok) radio.notify(t.postcardSaved)
      })
  }

  const setRoomQueryParam = (roomId: string | null) => {
    const url = new URL(window.location.href)
    if (roomId) url.searchParams.set(ROOM_PARAM, roomId)
    else url.searchParams.delete(ROOM_PARAM)
    window.history.replaceState(window.history.state, '', `${url.pathname}${url.search}${url.hash}`)
  }

  const joinFocusRoom = (roomId: string, notifyUser = true) => {
    setRoomQueryParam(roomId)
    radio.setLive(true, true)
    room.join(roomId)
    if (notifyUser) radio.notify(t.roomJoined(roomId))
  }

  const createFocusRoom = () => {
    const code = generateRoomId()
    joinFocusRoom(code, false)
    const invite = `${window.location.origin}/?${ROOM_PARAM}=${code}`
    void copyText(invite, t.roomLinkCopied)
  }

  const copyFocusRoomLink = () => {
    const code = room.state.get().room
    if (!code) return
    const invite = `${window.location.origin}/?${ROOM_PARAM}=${code}`
    void copyText(invite, t.roomLinkCopied)
  }

  const leaveFocusRoom = () => {
    room.leave()
    setRoomQueryParam(null)
    radio.notify(t.roomLeft)
  }

  const selectChannel = (channel: ChannelFilter) => {
    radio.setChannel(channel)
    if (channel !== 'favorites') {
      const matched = sceneForVibe(channel)
      if (matched) selectScene(matched)
      if (!syncingFromRoom && room.state.get().room) {
        room.sendVibe(channel)
      }
    }
  }

  const toggleLive = (live: boolean) => {
    radio.setLive(live)
  }

  const followScene = (follow: boolean) => {
    local.set(SCENE_SOUNDS_STORAGE, follow)
    sceneSounds = follow
    activeSoundMixer?.setFollowScene(follow)
    if (follow) {
      const target = visit
      const rain = cleared ? 0 : target.rain
      void loadScenesMeta().then(({ soundsFor }) => {
        if (sceneSounds && visit.scene === target.scene) ambience.applyPreset(soundsFor(target.scene, rain))
      })
    } else {
      ambience.muteAll()
    }
  }

  const applyTimeScene = () => {
    if (!followTime) return
    if (timer.state.get().phase === 'break' && timer.state.get().running) return
    const next = sceneForHour(new Date().getHours(), visit.scene, new Date().getDate())
    if (next !== visit.scene) selectScene(next, { manual: false })
  }

  const setFollowTime = (follow: boolean) => {
    local.set(FOLLOW_TIME_STORAGE, follow)
    followTime = follow
    activeScenePicker?.setFollowTime(follow)
    if (follow) applyTimeScene()
  }

  const toggleCrt = () => {
    crt = !crt
    rememberCrt(crt)
    syncCrt()
  }

  const closePanel = () => {
    if (panelId === null) return
    panelToken++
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
    const token = ++panelToken

    const label = PANEL_LABELS[id]
    const newlyOpened = panelHandle === null
    if (!panelHandle) {
      panelHandle = createPanel(label, closePanel)
    }

    activeScenePicker = null
    activeSoundMixer = null

    if (newlyOpened) {
      stageEl.appendChild(panelHandle.element)
      panelHandle.focus()
    }

    syncWaitingAndBottom()
    syncQuiet()

    const mount = async () => {
      if (id === 'music') {
        const { createTrackList } = await import('./TrackList.ts')
        if (token !== panelToken || !panelHandle) return
        const view = createTrackList({
          radio,
          likes,
          onSelectChannel: selectChannel,
          onShareAtmosphere: shareAtmosphere,
          onToggleLive: toggleLive,
        })
        panelHandle.setContent(label, view.nodes, view.dispose)
      } else if (id === 'scene') {
        const { createScenePicker } = await import('./ScenePicker.ts')
        if (token !== panelToken || !panelHandle) return
        const view = createScenePicker({
          scene: visit.scene,
          followTime,
          onSelect: (next) => selectScene(next, { manual: true }),
          onFollowTime: setFollowTime,
          onShareAtmosphere: shareAtmosphere,
          onSavePostcard: savePostcard,
        })
        activeScenePicker = view
        panelHandle.setContent(label, [view.element], view.dispose)
      } else if (id === 'sounds') {
        const { createSoundMixer } = await import('./SoundMixer.ts')
        if (token !== panelToken || !panelHandle) return
        const view = createSoundMixer({ ambience, followScene: sceneSounds, onFollowScene: followScene })
        activeSoundMixer = view
        panelHandle.setContent(label, view.nodes, view.dispose)
      } else {
        const { createFocusTimerView } = await import('./FocusTimerView.ts')
        if (token !== panelToken || !panelHandle) return
        const view = createFocusTimerView({
          timer,
          room,
          onCreateRoom: createFocusRoom,
          onCopyRoomLink: copyFocusRoomLink,
          onLeaveRoom: leaveFocusRoom,
        })
        panelHandle.setContent(label, [view.element], view.dispose)
      }
    }
    void mount()
  }

  const togglePanel = (id: PanelId) => {
    if (panelId === id) closePanel()
    else openPanel(id)
  }

  // ── Reactive wiring ──
  syncCrt()
  stage.show(visit.scene)
  if (typeof window.requestIdleCallback === 'function') {
    window.requestIdleCallback(() => syncSceneLabel(visit.scene), { timeout: 3_000 })
  } else {
    window.setTimeout(() => syncSceneLabel(visit.scene), 1_000)
  }

  // Time-of-day automatic scene clock.
  const timeInterval = window.setInterval(applyTimeScene, TIME_CHECK_MS)
  scope.add(() => window.clearInterval(timeInterval))
  if (followTime) applyTimeScene()

  // Sync Focus Room remote snapshots (channel + Pomodoro timer).
  scope.add(
    room.on('snapshot', (snap) => {
      syncingFromRoom = true
      try {
        if (radio.state.get().vibe !== snap.vibe) {
          radio.setChannel(snap.vibe)
        }
        timer.applyRoomTimer(snap.timer)
      } finally {
        syncingFromRoom = false
      }
    }),
  )
  if (initialRoom) joinFocusRoom(initialRoom, false)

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
    ({ phase, running, remaining }) => {
      const label = running
        ? phase === 'break'
          ? t.breakLeft(formatTime(remaining))
          : t.focusLeft(formatTime(remaining))
        : t.focus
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
      if (started) {
        if (pendingSharedAmbience) {
          const mix = pendingSharedAmbience
          pendingSharedAmbience = null
          ambience.applyPreset(mix, SCENE_SOUNDS_FADE_S)
        } else {
          applySceneSoundsIfActive()
        }
      }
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
        selectScene(next, { manual: true })
        void loadScenesMeta().then(({ getScene }) => {
          if (visit.scene === next) radio.notify(getScene(next).label[lang], 1800)
        })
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
