import { AMBIENCE_CHANNELS, type AmbienceKey } from '../../shared/ambience.ts'
import { createScope, el } from '../lib/dom.ts'
import { lang, t } from '../lib/i18n.ts'
import type { Ambience } from '../player/ambience.ts'

interface Options {
  ambience: Ambience
  /** Every scene brings its own sounds. */
  followScene: boolean
  onFollowScene: (follow: boolean) => void
}

interface LevelRow {
  key: AmbienceKey
  label: string
  button: HTMLButtonElement
  range: HTMLInputElement
}

/** Rain, a café, a fireplace… on top of the music. */
export const createSoundMixer = ({ ambience, followScene: initialFollow, onFollowScene }: Options) => {
  const scope = createScope()
  let followScene = initialFollow

  const rows: LevelRow[] = AMBIENCE_CHANNELS.map(({ key, label: labels, shortcut }) => {
    const label = labels[lang]
    const button = el(
      'button',
      {
        type: 'button',
        className: 'level-name',
        'aria-keyshortcuts': shortcut,
        title: shortcut ? t.key(shortcut) : undefined,
        onClick: () => ambience.toggle(key),
      },
      label,
    )
    const range = el('input', {
      className: 'range',
      type: 'range',
      min: 0,
      max: 100,
      step: 5,
      'aria-label': t.volumeOf(label),
      onInput: () => ambience.setLevel(key, Number(range.value) / 100),
    })
    return { key, label, button, range }
  })

  const mixer = el(
    'div',
    { className: 'mixer', role: 'group', 'aria-label': t.soundEffects },
    ...rows.map((row) => el('div', { className: 'level' }, row.button, row.range)),
  )

  const checkbox = el('input', {
    type: 'checkbox',
    checked: followScene,
    onChange: () => onFollowScene(checkbox.checked),
  })
  const muteButton = el('button', { type: 'button', className: 'text-btn', onClick: ambience.muteAll }, t.turnOff)
  const actions = el(
    'div',
    { className: 'panel-actions' },
    el('label', { className: 'check' }, checkbox, t.followScene),
  )

  const syncMuteButton = () => {
    const levels = ambience.state.get()
    const playing = AMBIENCE_CHANNELS.some(({ key }) => levels[key] > 0)
    if (playing && !followScene) {
      if (!muteButton.isConnected) actions.appendChild(muteButton)
    } else {
      muteButton.remove()
    }
  }

  scope.watch(
    ambience.state,
    (s) => s,
    (levels) => {
      for (const row of rows) {
        const percent = Math.round(levels[row.key] * 100)
        const on = percent > 0
        const loading = levels.loading[row.key] === true
        row.button.setAttribute('aria-pressed', String(on))
        row.button.textContent = loading ? `${row.label}…` : row.label
        row.range.value = String(percent)
        row.range.setAttribute('aria-valuetext', on ? `${percent}%` : t.off)
        row.range.style.setProperty('--fill', `${percent}%`)
      }
      syncMuteButton()
    },
  )

  const setFollowScene = (next: boolean) => {
    followScene = next
    checkbox.checked = next
    syncMuteButton()
  }

  return { nodes: [mixer, actions] as const, setFollowScene, dispose: scope.dispose }
}
