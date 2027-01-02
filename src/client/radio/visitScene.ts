import { recordManualScene, type SceneBagState } from '../../shared/sceneBag.ts'
import { rollRain, SCENE_IDS, type SceneId } from '../../shared/sceneIds.ts'
import { local } from '../lib/storage.ts'
import { chooseScene, SCENE_BAG_STORAGE } from './chooseScene.ts'

const SCENE_RAIN_STORAGE = 'sceneRain'
const CRT_STORAGE = 'crt'

/**
 * The scene of this visit. In the build, the script inside the HTML has already
 * chosen it to ask for its file (src/client/boot.ts). Call it once.
 */
export const resolveVisitScene = (): SceneId => {
  const chosen = document.documentElement.dataset.scene
  return SCENE_IDS.find((id) => id === chosen) ?? chooseScene(SCENE_IDS)
}

/** Remembers a manual choice so the next visit brings something different. */
export const rememberScene = (scene: SceneId): void => {
  local.set(SCENE_BAG_STORAGE, recordManualScene(SCENE_IDS, local.get<SceneBagState>(SCENE_BAG_STORAGE), scene))
}

/** Decides the weather every time a scene shows up, so it is not always the same picture. */
export const resolveSceneRain = (scene: SceneId): number => {
  const last = local.get<Partial<Record<SceneId, number>>>(SCENE_RAIN_STORAGE) ?? {}
  const rain = rollRain(scene, last[scene])
  local.set(SCENE_RAIN_STORAGE, { ...last, [scene]: rain })
  return rain
}

export const isCrtOn = (): boolean => {
  const param = new URLSearchParams(window.location.search).get('crt')
  if (param === '0' || param === 'false') return false
  if (param === '1' || param === 'true') return true
  return local.get<boolean>(CRT_STORAGE) ?? true
}

export const rememberCrt = (crt: boolean): void => local.set(CRT_STORAGE, crt)
