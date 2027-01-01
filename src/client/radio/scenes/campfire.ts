/** Campamento: a tent, a bonfire and a cat asleep in its warmth. */
import {
  bakeGlow,
  clamp,
  createPixels,
  createRng,
  createStars,
  dither,
  glow,
  gradient,
  hex,
  lightning,
  mix,
  noise,
  overlay,
  paintFlash,
  paintRain,
  paintStars,
  rect,
  terrain,
  type SceneFactory,
} from './pixels.ts'
import { fireLevel, FIRELIGHT, galaxy, GREY, paintFire, paintSleepingCat, paintSparks, pine } from './props.ts'
import { ellipse, line, poly } from './shapes.ts'

export const createCampfire: SceneFactory = (w, h) => {
  const ground = Math.round(h * 0.7)
  const fireX = Math.round(w * 0.5 + 8)
  const fireY = ground + 14
  const tent = fireX - 74

  const sky = createPixels(w, h)
  gradient(sky, 0, ground, ['#070d22', '#0d1a38', '#15304f', '#1f4a62', '#35706f'], 16)
  galaxy(sky, ground, 71, hex('#5d7fa6'), hex('#eaf4ff'))

  const land = createPixels(w, h)
  terrain(land, (x) => ground - 30 - noise(x / 60, 0, 6) * 34 - noise(x / 17, 1, 6) * 8, ground + 4, hex('#173648'))
  const rng = createRng(33)
  for (let x = -4; x < w + 8; x += 7 + Math.floor(rng() * 6)) {
    pine(land, x, ground + 3, 30 + Math.round(rng() * 24), hex('#0f2738'))
  }
  for (let x = -8; x < w + 12; x += 15 + Math.floor(rng() * 12)) {
    if (Math.abs(x - fireX + 20) > 88) pine(land, x, ground + 6, 66 + Math.round(rng() * 46), hex('#091826'))
  }
  terrain(land, (x) => ground + 2 + (noise(x / 40, 0, 13) - 0.5) * 5, h, (x, y, top) => {
    const k = clamp((y - top) / (h - ground)) * 1.3
    return k > dither(x, y) ? hex('#050b14') : hex('#0e1e26')
  })

  // Tent: the side that faces the fire is the bright one
  const base = ground + 9
  poly(land, [[tent - 40, base], [tent - 8, base - 50], [tent + 12, base]], hex('#8c4a35'))
  poly(land, [[tent - 8, base - 50], [tent + 12, base], [tent + 46, base - 4], [tent + 24, base - 47]], hex('#d98046'))
  poly(land, [[tent - 8, base - 50], [tent - 15, base], [tent + 6, base]], hex('#2c1620'))
  poly(land, [[tent - 8, base - 50], [tent - 20, base], [tent - 15, base]], hex('#b2603f'))
  line(land, tent - 8, base - 50, tent + 24, base - 47, 1, hex('#f2aa66'))
  line(land, tent - 41, base + 2, tent - 50, base + 5, 1, hex('#5b4a46'))
  line(land, tent + 46, base - 3, tent + 54, base + 4, 1, hex('#5b4a46'))
  glow(land, tent - 5, base - 8, 15, 22, hex('#ffbf73'), 0.4, base - 40, base)

  // A log to sit on, with a mug left on it
  const log = fireX + 72
  line(land, log - 20, ground + 11, log + 20, ground + 11, 10, hex('#3a2522'))
  line(land, log - 20, ground + 8, log + 18, ground + 8, 2, hex('#7d4c36'))
  ellipse(land, log - 21, ground + 11, 4, 5, hex('#a8714c'))
  ellipse(land, log - 21, ground + 11, 2, 3, hex('#6b4232'))
  rect(land, log + 3, ground, 7, 7, hex('#c6d3cf'))
  rect(land, log + 3, ground, 2, 7, hex('#f0f4ea'))
  rect(land, log + 10, ground + 2, 2, 3, hex('#9cabab'))

  // Stones around the fire
  for (let i = 0; i < 9; i++) {
    const a = (i / 8) * Math.PI
    ellipse(land, fireX + Math.cos(a) * 22, fireY + Math.sin(a) * 5, 3, 2, mix(hex('#4f4a52'), hex('#a8785c'), i % 2 === 0 ? 0.3 : 0.6))
  }

  const stars = createStars(w, Math.round(ground * 0.75), 19, 1.2)
  const catX = fireX + 46

  const airLight = bakeGlow(w, h, fireX, fireY - 10, 128, 84)
  const groundLight = bakeGlow(w, h, fireX, fireY + 4, 112, 24, ground)

  return {
    paint(out, t, { rain, storm }) {
      out.data.set(sky.data)
      paintStars(out, stars, t, hex('#eef6ff'))
      paintFlash(out, lightning(t, storm) * 0.24, hex('#cfe2f2'), ground)
      overlay(out, land)
      const level = fireLevel(t)
      airLight(out, FIRELIGHT, 0.3 * level)
      groundLight(out, FIRELIGHT, 0.5 * level)
      paintFire(out, fireX, fireY, 32, 42, t)
      line(out, fireX - 15, fireY + 3, fireX + 12, fireY - 3, 4, hex('#4a2a24'))
      line(out, fireX - 12, fireY - 3, fireX + 15, fireY + 3, 4, hex('#33201f'))
      rect(out, fireX - 7, fireY, 7, 1, hex('#ff8a3c'))
      paintSparks(out, fireX, fireY - 30, 62, t)
      paintSleepingCat(out, catX, fireY + 8, 1.05, t, GREY, -1)
      paintRain(out, t, Math.max(rain, storm), hex('#b8d2dc'))
    },
  }
}
