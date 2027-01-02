# sudo.fm CLI

Full-screen truecolor pixel-art lofi focus radio right inside your terminal — zero scrollback pollution, 5 animated scenes at 12 FPS, rain overlay, live sync, and keyboard controls.

## Usage

```bash
npx sudo.fm
# or with Bun
bunx sudo.fm
```

### Options

```bash
npx sudo.fm --channel beats     # all | study | rain | night | beats | ambient
npx sudo.fm --scene aurora      # night | aurora | synth | sakura | campfire
npx sudo.fm --rain              # start with animated pixel rain on screen
npx sudo.fm --live              # deterministic live broadcast synced with everyone
npx sudo.fm --list              # print tracks for the channel
npx sudo.fm --base http://localhost:5173
```

### Keyboard Controls

| Key | Action |
| --- | --- |
| `Space` | Pause / Resume |
| `←` / `→` (`p` / `n`) | Previous / Next track |
| `S` | Cycle full-screen pixel scene (`Night City`, `Aurora`, `Neon Highway`, `Sakura Moon`, `Campfire`) |
| `R` | Toggle animated pixel rain overlay |
| `1` – `6` | Switch channel |
| `L` | Toggle Live broadcast sync |
| `Q` / `Ctrl+C` | Quit and restore terminal cleanly |

## Requirements

- Node.js 20+ (or Bun)
- One of `mpv`, `ffplay` (FFmpeg), `afplay` (built-in on macOS), or `mpg123`
