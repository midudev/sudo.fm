import { pickNextVisitScene, sceneForVibe, type SceneBagState } from '../../shared/sceneBag.ts'
import type { SceneId } from '../../shared/scenes.ts'
import { CHANNEL_PARAM } from '../../shared/site.ts'
import { local } from '../lib/storage.ts'

export const SCENE_BAG_STORAGE = 'sceneBag'

/** Decides the scene for this visit, out of `ids`. Call it once: every call draws a new one. */
export const chooseScene = (ids: readonly SceneId[]): SceneId => {
  const matched = sceneForVibe(new URLSearchParams(window.location.search).get(CHANNEL_PARAM))
  if (matched) return matched
  const { scene, state } = pickNextVisitScene(ids, local.get<SceneBagState>(SCENE_BAG_STORAGE))
  local.set(SCENE_BAG_STORAGE, state)
  return scene
}
