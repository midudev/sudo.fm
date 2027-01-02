# Scene SDK — Crear escenas pixel art para sudo.fm

Cada escena de **sudo.fm** se dibuja con código puro en TypeScript sobre un buffer de píxeles (`Pixels`) a 12 FPS — sin imágenes ni spritesheets, y cada una viaja en su propio chunk lazy-loaded.

## Empieza rápido

1. Genera una escena base:

```bash
bun run scene:new miescena "Tu Nombre"
```

2. Arranca el servidor de desarrollo y abre el **Scene Sandbox**:

```bash
bun run dev
# Abre http://localhost:5173/dev/scenes?scene=miescena
```

El sandbox te permite probar tu escena en `16:9`, `9:16` (móvil) y `1:1`, activar el modo CRT, ajustar lluvia y tormenta en vivo y vigilar los FPS.

## Cómo funciona una escena

Una escena exporta una `SceneFactory` desde `src/client/radio/scenes/<id>.ts`:

```ts
import { fillRect, gradient, rgba, type Pixels, type SceneFactory, type Weather } from './pixels.ts'

export const createMiescena: SceneFactory = (w, h) => {
  // Precalcula proporciones a partir de (w, h) aquí — evita crear objetos en paint()
  return {
    paint(px: Pixels, t: number, weather: Weather) {
      // Dibuja usando las utilidades de ./pixels.ts
    },
  }
}
```

### Buenas prácticas

- **Rejilla adaptable:** `w` y `h` dependen de la proporción de la ventana (lado corto ≈ 240 píxeles de arte). Coloca los elementos de forma proporcional (`w * 0.5`, `h * 0.7`...) para que funcione tanto en escritorio como en móvil.
- **Sin basura por frame:** Precalcula estrellas, edificios o paletas fuera de `paint(px, t, weather)` para que vaya fluido a 12 FPS incluso en portátiles con poca batería.
- **Respeta `weather`:** Usa `weather.rain` (`0..1`) y `weather.storm` (`0..1`) si en tu escena puede llover o haber relámpagos.
- **No cambies la salida de `pixels.ts`:** Las demás escenas dependen de su comportamiento exacto.

## Registrar tu escena

1. Añade tu `id` a `SceneId` y una entrada en `SCENES` dentro de `src/shared/scenes.ts` (con `label` y `subtitle` en inglés y español, `ambiencePreset` recomendado y tu crédito opcional `author: { name, url }`).
2. Añade la importación lazy en `src/client/radio/scenes/index.ts`.
3. Añade el degradado de carga (`wide` y `tall`) en `src/client/radio/scenes/glow.ts`.
4. Comprueba que todo pasa:

```bash
bun run check
```

Tu crédito de autor aparecerá automáticamente en el selector de escenas cuando alguien elija la tuya.
