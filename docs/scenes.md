# Scene SDK — Creating Pixel Art Scenes for sudo.fm

Every scene in **sudo.fm** is drawn procedurally with pure TypeScript on a pixel buffer (`Pixels`) at 12 FPS — no images, no spritesheets, and lazy-loaded in its own tiny chunk.

## Quick start

1. Scaffold a starter scene:

```bash
bun run scene:new myscene "Your Name"
```

2. Start the dev server and open the live **Scene Sandbox**:

```bash
bun run dev
# Open http://localhost:5173/dev/scenes?scene=myscene
```

The sandbox lets you test your scene at `16:9`, `9:16` (mobile), and `1:1`, toggle CRT mode, scrub rain and storm intensity, and monitor live FPS.

## How a scene works

A scene exports a `SceneFactory` from `src/client/radio/scenes/<id>.ts`:

```ts
import { fillRect, gradient, rgba, type Pixels, type SceneFactory, type Weather } from './pixels.ts'

export const createMyscene: SceneFactory = (w, h) => {
  // Precompute layout from (w, h) once — avoid allocations inside paint()!
  return {
    paint(px: Pixels, t: number, weather: Weather) {
      // Draw using helpers from ./pixels.ts
    },
  }
}
```

### Rules of thumb

- **Adaptive grid:** `w` and `h` depend on the window aspect ratio (shortest side ≈ 240 art pixels). Always position elements proportionally (`w * 0.5`, `h * 0.7`, etc.) so both desktop and mobile look great.
- **Zero per-frame garbage:** Precompute star coordinates, buildings, or static palettes in the factory closure; keep `paint(px, t, weather)` fast and allocation-free.
- **Respect `weather`:** Use `weather.rain` (`0..1`) and `weather.storm` (`0..1`) if your scene can rain or get thunder flashes.
- **Never edit `pixels.ts` behavior:** Existing scenes rely on deterministic output.

## Registering your scene

1. Add your `id` to `SceneId` and an entry in `SCENES` inside `src/shared/scenes.ts` (include both `en` and `es` `label` + `subtitle`, recommended `ambiencePreset`, and your optional `author: { name, url }`).
2. Add the lazy loader in `src/client/radio/scenes/index.ts`.
3. Add a wide & tall gradient fallback in `src/client/radio/scenes/glow.ts`.
4. Verify everything passes:

```bash
bun run check
```

Your author credit automatically appears in the Scene Picker whenever listeners select your scene!
