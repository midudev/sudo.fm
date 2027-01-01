import { SCENES, type SceneId } from '../../shared/scenes.ts'
import { createScope, el } from '../lib/dom.ts'
import { createSceneThumb } from './SceneThumb.ts'

interface Options {
  scene: SceneId
  onSelect: (scene: SceneId) => void
}

export const createScenePicker = ({ scene, onSelect }: Options) => {
  const scope = createScope()
  const buttons = new Map<SceneId, HTMLButtonElement>()
  let current = scene

  const container = el(
    'div',
    { className: 'thumbs', role: 'group', 'aria-label': 'Escena' },
    ...SCENES.map((item) => {
      const thumb = createSceneThumb(item.id)
      scope.add(thumb.dispose)
      const button = el(
        'button',
        {
          type: 'button',
          className: 'thumb-btn',
          'aria-pressed': item.id === scene,
          onClick: () => onSelect(item.id),
        },
        thumb.element,
        el('span', null, item.label),
      )
      buttons.set(item.id, button)
      return button
    }),
  )

  const setScene = (next: SceneId) => {
    if (next === current) return
    buttons.get(current)?.setAttribute('aria-pressed', 'false')
    buttons.get(next)?.setAttribute('aria-pressed', 'true')
    current = next
  }

  return { element: container, setScene, dispose: scope.dispose }
}
