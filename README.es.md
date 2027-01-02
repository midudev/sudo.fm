<p align="center">
  <a href="https://sudo.fm"><img src="./docs/portada.webp" alt="sudo.fm en marcha: una cabina de radio de madrugada, en pixel art, con el reproductor debajo" width="100%"></a>
</p>

<h1 align="center">sudo.fm</h1>

<p align="center">
  Radio lo-fi para estudiar, programar y concentrarte.<br>
  Música instrumental, escenas en pixel art y ningún anuncio.
</p>

<p align="center">
  <a href="https://sudo.fm"><strong>Escuchar en sudo.fm</strong></a>
</p>

<p align="center">
  <a href="./README.md">English</a> · Español
</p>

## Qué tiene

- **485 canciones y 24 horas de música** instrumental, con cinco canales: estudio, lluvia, noche, beats y ambient — más filtro de **Favoritas** y modo **En directo** sincronizado para escuchar exactamente la misma canción a la vez.
- **46 escenas animadas** en pixel art, dibujadas por código en un `<canvas>`. Elige una, sigue la hora del día, comparte tu atmósfera completa por enlace o guarda una postal en PNG.
- **Sonidos de ambiente** para mezclar con la música: lluvia, tormenta, café, hoguera, tren, vinilo y ruido marrón.
- **Temporizador Pomodoro** (25 / 50 / 5 min) con ciclos automáticos de descanso, cuenta atrás en la pestaña, pausa opcional al terminar y **salas de enfoque efímeras** (`/?room=<código>`) para sincronizar música y temporizador sin registro ni chat.
- **Mini reproductor flotante** (Document Picture-in-Picture) y **modo CRT**, para verlo como en una tele antigua.
- **Overlay para OBS (`/obs`) y widget embebible (`/embed`)** con créditos CC BY 4.0 para directos sin problemas de copyright.
- **PWA instalable con reproducción offline** que guarda en caché tus canciones favoritas.
- **Integraciones para devs:** CLI en terminal ([`packages/cli`](./packages/cli)), extensión para VS Code / Cursor ([`packages/vscode`](./packages/vscode)), extensión para Raycast ([`packages/raycast`](./packages/raycast)) y catálogo público en [`/catalog.json`](https://sudo.fm/catalog.json).
- **En español y en inglés.** La web sigue el idioma de tu navegador, y puedes cambiarlo en la pantalla de inicio.
- **Sin registro ni estadísticas de escucha.** Tus favoritas, el volumen y lo último que sonó se guardan solo en tu navegador.

<p align="center">
  <img src="./docs/escenas.webp" alt="Doce de las escenas: escritorio, aurora, puesto de ramen, cerezos, tranvía de Lisboa, azotea, ciudad de neón, campamento, cine, velero, recreativos y faro con tormenta" width="100%">
</p>

## Atajos

| Tecla | Acción |
|---|---|
| <kbd>Espacio</kbd> | Reproducir o pausar |
| <kbd>←</kbd> <kbd>→</kbd> | Canción anterior o siguiente |
| <kbd>↑</kbd> <kbd>↓</kbd> | Volumen |
| <kbd>M</kbd> | Silenciar |
| <kbd>L</kbd> | Marcar como favorita |
| <kbd>S</kbd> | Cambiar de escena |
| <kbd>T</kbd> | Lista de canciones |
| <kbd>R</kbd> <kbd>C</kbd> <kbd>F</kbd> <kbd>V</kbd> <kbd>B</kbd> | Lluvia, café, hoguera, vinilo y ruido marrón |
| <kbd>E</kbd> | Modo CRT |

## Cómo está hecho

TypeScript nativo y Vite, con [Bun](https://bun.sh), sin frameworks ni librerías de componentes. Todo se sirve desde Cloudflare:

```
navegador ──▶ sudo.fm         Workers Static Assets: HTML prerenderizado, JS y escenas
    └───────▶ audio.sudo.fm   R2: canciones en AAC, con caché de un año
```

## Ponerlo en marcha

Necesitas [Bun](https://bun.sh) 1.5 y Node 24.

```bash
git clone https://github.com/midudev/sudo.fm.git
cd sudo.fm
bun install
bun run dev
```

La radio queda en http://localhost:5173. Las canciones no están en el repositorio, así que verás la radio, pero no sonará hasta que pongas audio en `audio/`. La guía explica cómo [añadir las tuyas](./docs/guia.md#añadir-canciones).

Cada push a `main` publica la web, siempre que pasen los tipos, el lint y los tests.

## Documentación

- [Scene SDK](./docs/escenas.md) ([English](./docs/scenes.md)): crea y previsualiza nuevas escenas pixel art con `bun run scene:new` y `/dev/scenes`.
- [Guía técnica](./docs/guia.md): desarrollo, [canciones](./docs/guia.md#añadir-canciones), [idiomas](./docs/guia.md#idiomas), [deploy](./docs/guia.md#deploy), [audio en R2](./docs/guia.md#audio-en-r2), reproductor y rendimiento.
- [Flujo con Suno](./SUNO_WORKFLOW.md): de una idea a una canción en antena.

## Música, sonidos y fuentes

- **Canciones:** son de sus artistas, con licencia [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). El autor, el origen y los cambios de cada una están en `catalog/tracks.json`, y la web los acredita en [`/canciones`](https://sudo.fm/canciones). Los archivos no están en este repositorio.
- **Sonidos de ambiente:** autores y licencias en [`public/ambience/CREDITS.md`](./public/ambience/CREDITS.md).
- **Fuentes:** Geist, con licencia [SIL OFL 1.1](./public/fonts/LICENSE.txt).

## Licencia

Copyright © 2026-2027 Miguel Ángel Durán (midudev).

El código es software libre con licencia [GNU AGPL 3.0](./LICENSE). Puedes usarlo, estudiarlo, modificarlo y compartirlo. Si distribuyes una versión modificada o la ofreces por internet, tienes que publicar su código con la misma licencia.

La licencia del código no incluye:

- **Canciones, sonidos y fuentes:** mantienen las licencias indicadas arriba.
- **Nombre:** si publicas tu propia versión, usa otro nombre y otro dominio que no se confundan con sudo.fm.
