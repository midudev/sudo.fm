import { getScene, SCENES, type SceneId } from '../../shared/scenes.ts'
import { createScope, el } from '../lib/dom.ts'
import { lang, t } from '../lib/i18n.ts'
import { createSceneThumb } from './SceneThumb.ts'

interface Options {
  scene: SceneId
  followTime: boolean
  onSelect: (scene: SceneId) => void
  onFollowTime: (follow: boolean) => void
  onShareAtmosphere: () => void
  onSavePostcard: () => void
}

export const createScenePicker = ({
  scene,
  followTime: initialFollowTime,
  onSelect,
  onFollowTime,
  onShareAtmosphere,
  onSavePostcard,
}: Options) => {
  const scope = createScope()
  const buttons = new Map<SceneId, HTMLButtonElement>()
  let current = scene

  const followCheckbox = el('input', {
    type: 'checkbox',
    checked: initialFollowTime,
    onChange: () => onFollowTime(followCheckbox.checked),
  })

  const authorEl = el('p', { className: 'scene-credit' })

  const updateAuthor = (id: SceneId) => {
    const { author } = getScene(id)
    if (!author) {
      authorEl.replaceChildren()
      authorEl.style.display = 'none'
      return
    }
    authorEl.style.display = 'block'
    authorEl.replaceChildren(
      author.url
        ? el('a', { href: author.url, target: '_blank', rel: 'noreferrer' }, t.sceneBy(author.name))
        : t.sceneBy(author.name),
    )
  }

  const actions = el(
    'div',
    { className: 'panel-actions scene-actions' },
    el('label', { className: 'check' }, followCheckbox, t.followTimeOfDay),
    el(
      'div',
      { className: 'scene-share-row' },
      el('button', { type: 'button', className: 'text-btn', onClick: onShareAtmosphere }, t.copyAtmosphere),
      el('button', { type: 'button', className: 'text-btn', onClick: onSavePostcard }, t.savePostcard),
    ),
  )

  const grid = el(
    'div',
    { className: 'thumbs', role: 'group', 'aria-label': t.scene },
    ...SCENES.map((item) => {
      const thumb = createSceneThumb(item.id, { lazy: true })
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
        el('span', null, item.label[lang]),
      )
      buttons.set(item.id, button)
      return button
    }),
  )

  updateAuthor(scene)

  const container = el('div', { className: 'scene-picker' }, actions, authorEl, grid)

  const setScene = (next: SceneId) => {
    if (next === current) return
    buttons.get(current)?.setAttribute('aria-pressed', 'false')
    buttons.get(next)?.setAttribute('aria-pressed', 'true')
    current = next
    updateAuthor(next)
  }

  const setFollowTime = (follow: boolean) => {
    followCheckbox.checked = follow
  }

  return { element: container, setScene, setFollowTime, dispose: scope.dispose }
}
