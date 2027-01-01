import { SCENES, type SceneId } from '../../shared/scenes.ts'
import { SceneThumb } from './SceneThumb.tsx'

interface Props {
  scene: SceneId
  onSelect: (scene: SceneId) => void
}

export const ScenePicker = ({ scene, onSelect }: Props) => (
  <div className="thumbs" role="group" aria-label="Escena">
    {SCENES.map((item) => (
      <button
        key={item.id}
        type="button"
        className="thumb-btn"
        aria-pressed={item.id === scene}
        onClick={() => onSelect(item.id)}
      >
        <SceneThumb scene={item.id} />
        <span>{item.label}</span>
      </button>
    ))}
  </div>
)
