/**
 * Scaffolds a new procedural pixel-art scene for community contributors.
 *
 * Usage:
 *   bun run scene:new <scene-id> [author-name]
 */
import { existsSync } from 'node:fs'
import { writeFile } from 'node:fs/promises'
import path from 'node:path'

const ID_PATTERN = /^[a-z][a-z0-9]{1,20}$/

const rawId = process.argv[2]?.trim().toLowerCase()
const author = process.argv[3]?.trim()

if (!rawId || !ID_PATTERN.test(rawId)) {
  console.error('Usage: bun run scene:new <id> [author-name]')
  console.error('Scene id must be 2-21 lowercase letters/digits starting with a letter (e.g. "rooftop2").')
  process.exit(1)
}

const pascal = `${rawId[0]!.toUpperCase()}${rawId.slice(1)}`
const sceneFile = path.join(process.cwd(), 'src', 'client', 'radio', 'scenes', `${rawId}.ts`)

if (existsSync(sceneFile)) {
  console.error(`Scene already exists: ${path.relative(process.cwd(), sceneFile)}`)
  process.exit(1)
}

const template = `import {
  drawRain,
  fillRect,
  gradient,
  pixel,
  rgba,
  type Pixels,
  type SceneFactory,
  type Weather,
} from './pixels.ts'

const SKY_TOP = rgba(18, 16, 40)
const SKY_BOT = rgba(52, 36, 74)
const GROUND = rgba(20, 17, 32)
const STAR = rgba(246, 239, 226)
const LAMP = rgba(255, 199, 107)

export const create${pascal}: SceneFactory = (w: number, h: number) => {
  const horizon = Math.round(h * 0.68)

  return {
    paint(px: Pixels, t: number, weather: Weather) {
      gradient(px, 0, 0, w, horizon, SKY_TOP, SKY_BOT)
      fillRect(px, 0, horizon, w, h - horizon, GROUND)

      // Twinkling stars
      for (let i = 0; i < 18; i++) {
        const sx = (i * 53 + 17) % w
        const sy = (i * 29 + 11) % Math.max(1, horizon - 12)
        if (((Math.floor(t * 2 + i) % 5) !== 0)) pixel(px, sx, sy, STAR)
      }

      // Warm window / lamp glow
      const cx = Math.round(w * 0.5)
      fillRect(px, cx - 8, horizon - 18, 16, 18, rgba(36, 30, 56))
      fillRect(px, cx - 4, horizon - 13, 8, 8, LAMP)

      if (weather.rain > 0) drawRain(px, t, weather.rain)
    },
  }
}
`

await writeFile(sceneFile, template, 'utf8')

console.log(`Created ${path.relative(process.cwd(), sceneFile)}`)
console.log('')
console.log('Next steps to register your scene:')
console.log(`1. Add '${rawId}' to SceneId and SCENES in src/shared/scenes.ts${author ? ` (author: { name: '${author}' })` : ''}`)
console.log(`2. Add ${rawId}: () => import('./${rawId}.ts').then((m) => m.create${pascal}) to src/client/radio/scenes/index.ts`)
console.log(`3. Add a wide/tall glow entry for '${rawId}' in src/client/radio/scenes/glow.ts`)
console.log(`4. Preview live at http://localhost:5173/dev/scenes?scene=${rawId} (run: bun run dev)`)
console.log('5. Run bun run check before opening your PR!')
