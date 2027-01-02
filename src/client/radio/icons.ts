import { svgEl, type SvgAttrs } from '../lib/dom.ts'
import {
  CLOSE_ICON,
  HEART_ICON,
  HEART_OUTLINE_ICON,
  LIST_ICON,
  MUTED_ICON,
  NEXT_ICON,
  PAUSE_ICON,
  PIP_ICON,
  PLACE_ICON,
  PLAY_ICON,
  PREV_ICON,
  SOUNDS_ICON,
  SPEAKER_ICON,
  TIMER_ICON,
  type IconBitmap,
} from './iconPaths.ts'

const pixelIcon =
  (bitmap: IconBitmap) =>
  (attrs?: SvgAttrs): SVGSVGElement =>
    svgEl(
      'svg',
      {
        viewBox: `0 0 ${bitmap.width} ${bitmap.height}`,
        'aria-hidden': true,
        focusable: 'false',
        'shape-rendering': 'crispEdges',
        ...attrs,
      },
      svgEl('path', { d: bitmap.d, fill: 'currentColor' }),
    )

export const playIcon = pixelIcon(PLAY_ICON)
export const pauseIcon = pixelIcon(PAUSE_ICON)
export const nextIcon = pixelIcon(NEXT_ICON)
export const prevIcon = pixelIcon(PREV_ICON)
export const heartIcon = pixelIcon(HEART_ICON)
export const heartOutlineIcon = pixelIcon(HEART_OUTLINE_ICON)
export const mutedIcon = pixelIcon(MUTED_ICON)
export const closeIcon = pixelIcon(CLOSE_ICON)
export const speakerIcon = pixelIcon(SPEAKER_ICON)
export const listIcon = pixelIcon(LIST_ICON)
export const placeIcon = pixelIcon(PLACE_ICON)
export const soundsIcon = pixelIcon(SOUNDS_ICON)
export const timerIcon = pixelIcon(TIMER_ICON)
export const pipIcon = pixelIcon(PIP_ICON)
