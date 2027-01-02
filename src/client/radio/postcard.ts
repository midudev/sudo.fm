/**
 * Exports the live pixel-art scene as a crisp 1200x675 PNG postcard with track
 * info and sudo.fm branding, directly from the client canvas with zero server work.
 */
import type { SceneId } from '../../shared/sceneIds.ts'
import type { StageFrame } from './stage.ts'

export interface PostcardOptions {
  frame: StageFrame
  sceneId: SceneId
  sceneLabel: string
  trackTitle?: string
  trackArtist?: string
}

const WIDTH = 1200
const HEIGHT = 675

const canvasToBlob = (canvas: HTMLCanvasElement): Promise<Blob | null> =>
  new Promise((resolve) => canvas.toBlob(resolve, 'image/png'))

/** Renders a pixel-sharp postcard canvas from a `StageFrame`. */
export const renderPostcardCanvas = ({ frame, sceneLabel, trackTitle, trackArtist }: PostcardOptions): HTMLCanvasElement => {
  const source = document.createElement('canvas')
  source.width = frame.width
  source.height = frame.height
  const sctx = source.getContext('2d')!
  const img = new ImageData(new Uint8ClampedArray(frame.bytes), frame.width, frame.height)
  sctx.putImageData(img, 0, 0)

  const out = document.createElement('canvas')
  out.width = WIDTH
  out.height = HEIGHT
  const ctx = out.getContext('2d')!
  ctx.imageSmoothingEnabled = false

  // Cover-fit source pixels cleanly without blurring.
  const scale = Math.max(WIDTH / frame.width, HEIGHT / frame.height)
  const drawW = Math.round(frame.width * scale)
  const drawH = Math.round(frame.height * scale)
  const dx = Math.round((WIDTH - drawW) / 2)
  const dy = Math.round((HEIGHT - drawH) / 2)
  ctx.drawImage(source, dx, dy, drawW, drawH)

  // Subtle bottom gradient scrim so typography is always legible.
  const grad = ctx.createLinearGradient(0, HEIGHT * 0.52, 0, HEIGHT)
  grad.addColorStop(0, 'rgba(9, 7, 18, 0)')
  grad.addColorStop(1, 'rgba(9, 7, 18, 0.84)')
  ctx.fillStyle = grad
  ctx.fillRect(0, HEIGHT * 0.52, WIDTH, HEIGHT * 0.48)

  ctx.fillStyle = '#f6efe2'
  ctx.font = '400 32px "Geist Pixel", monospace'
  ctx.fillText('sudo.fm', 48, 72)

  if (trackTitle) {
    ctx.font = '400 44px "Geist Pixel", monospace'
    ctx.fillText(trackTitle.slice(0, 42), 48, HEIGHT - 96)
  }

  ctx.fillStyle = '#c4b7ab'
  ctx.font = '400 22px "Geist Mono", monospace'
  const meta = [trackArtist, sceneLabel].filter(Boolean).join(' · ')
  ctx.fillText(meta || 'sudo.fm', 48, HEIGHT - 52)

  return out
}

/** Downloads (or shares on mobile) a PNG postcard of the current scene. */
export const exportPostcard = async (options: PostcardOptions): Promise<boolean> => {
  await document.fonts?.ready
  const canvas = renderPostcardCanvas(options)
  const blob = await canvasToBlob(canvas)
  if (!blob) return false

  const filename = `sudo-fm-${options.sceneId}.png`
  const file = new File([blob], filename, { type: 'image/png' })

  if (
    typeof navigator.canShare === 'function' &&
    matchMedia('(pointer: coarse)').matches &&
    navigator.canShare({ files: [file] })
  ) {
    try {
      await navigator.share({ files: [file], title: options.trackTitle ? `${options.trackTitle} · sudo.fm` : 'sudo.fm' })
      return true
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return false
    }
  }

  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 5_000)
  return true
}
