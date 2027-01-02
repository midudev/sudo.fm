<p align="center">
  <a href="https://sudo.fm"><img src="./docs/portada.webp" alt="sudo.fm playing: a radio booth late at night, in pixel art, with the player below" width="100%"></a>
</p>

<h1 align="center">sudo.fm</h1>

<p align="center">
  Lofi radio for studying, coding and focusing.<br>
  Instrumental music, pixel art scenes and not a single ad.
</p>

<p align="center">
  <a href="https://sudo.fm"><strong>Listen at sudo.fm</strong></a>
</p>

<p align="center">
  English · <a href="./README.es.md">Español</a>
</p>

## What you get

- **485 songs and 24 hours of instrumental music**, in five channels: study, rain, night, beats and ambient — plus a **Favorites** filter and **Live sync** mode so everyone tuned in hears the exact same song at the exact same second.
- **46 animated scenes** in pixel art, drawn with code on a `<canvas>`. Pick one, follow your local time of day, share your full atmosphere URL, or download a PNG postcard.
- **Ambient sounds** to mix with the music: rain, storm, café, fire, train, vinyl and brown noise.
- **Pomodoro focus timer** (25 / 50 / 5 min) with auto-cycle breaks, tab-title countdown, optional pause on finish, and **ephemeral Focus Rooms** (`/?room=<code>`) to sync music and timer with friends without sign-up or chat.
- **Floating mini player** (Document Picture-in-Picture) and **CRT mode**, to watch it like an old TV.
- **OBS overlay (`/obs`) and embed widget (`/embed`)** with explicit CC BY 4.0 attribution for DMCA-safe streams and sites.
- **Installable PWA with offline playback** that caches your favorite songs.
- **Developer integrations:** terminal CLI ([`packages/cli`](./packages/cli)), VS Code / Cursor extension ([`packages/vscode`](./packages/vscode)), Raycast extension ([`packages/raycast`](./packages/raycast)), and a public [`/catalog.json`](https://sudo.fm/catalog.json).
- **English and Spanish.** The site follows the language of your browser, and you can switch it from the start screen.
- **No sign-up and no listening stats.** Your favorites, the volume and the last song you played stay in your browser.

<p align="center">
  <img src="./docs/escenas.webp" alt="Twelve of the scenes: desk, aurora, ramen stand, cherry trees, Lisbon tram, rooftop, neon city, campsite, cinema, sailboat, arcade and lighthouse in a storm" width="100%">
</p>

## Shortcuts

| Key | Action |
|---|---|
| <kbd>Space</kbd> | Play or pause |
| <kbd>←</kbd> <kbd>→</kbd> | Previous or next song |
| <kbd>↑</kbd> <kbd>↓</kbd> | Volume |
| <kbd>M</kbd> | Mute |
| <kbd>L</kbd> | Save to favorites |
| <kbd>S</kbd> | Change the scene |
| <kbd>T</kbd> | List of songs |
| <kbd>R</kbd> <kbd>C</kbd> <kbd>F</kbd> <kbd>V</kbd> <kbd>B</kbd> | Rain, café, fire, vinyl and brown noise |
| <kbd>E</kbd> | CRT mode |

## How it is made

Native TypeScript and Vite, with [Bun](https://bun.sh), and no frameworks or component libraries. Everything is served from Cloudflare:

```
browser ──▶ sudo.fm         Workers Static Assets: prerendered HTML, JS and scenes
   └──────▶ audio.sudo.fm   R2: songs in AAC, cached for a year
```

## Run it

You need [Bun](https://bun.sh) 1.5 and Node 24.

```bash
git clone https://github.com/midudev/sudo.fm.git
cd sudo.fm
bun install
bun run dev
```

The radio runs at http://localhost:5173. The songs are not in the repository, so you will see the radio, but it will not play until you put some audio in `audio/`. The guide explains how to [add your own](./docs/guia.md#añadir-canciones).

Every push to `main` publishes the site, as long as the types, the linter and the tests pass.

## Documentation

- [Scene SDK](./docs/scenes.md) ([Español](./docs/escenas.md)): create and preview new pixel-art scenes with `bun run scene:new` and `/dev/scenes`.
- [Technical guide](./docs/guia.md) (Spanish): development, [songs](./docs/guia.md#añadir-canciones), [languages](./docs/guia.md#idiomas), [deploys](./docs/guia.md#deploy), [audio on R2](./docs/guia.md#audio-en-r2), player and performance.
- [Suno workflow](./SUNO_WORKFLOW.md) (Spanish): from an idea to a song on air.

## Music, sounds and fonts

- **Songs:** they belong to their artists, licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The author, source and changes of each one are in `catalog/tracks.json`, and the site credits them at [`/songs`](https://sudo.fm/songs). The files are not in this repository.
- **Ambient sounds:** authors and licenses in [`public/ambience/CREDITS.md`](./public/ambience/CREDITS.md).
- **Fonts:** Geist, licensed under the [SIL OFL 1.1](./public/fonts/LICENSE.txt).

## License

Copyright © 2026-2027 Miguel Ángel Durán (midudev).

The code is free software under the [GNU AGPL 3.0](./LICENSE). You can use it, study it, change it and share it. If you distribute a modified version or offer it over the internet, you have to publish its code under the same license.

The code license does not cover:

- **Songs, sounds and fonts:** they keep the licenses listed above.
- **The name:** if you publish your own version, use another name and another domain that cannot be confused with sudo.fm.
