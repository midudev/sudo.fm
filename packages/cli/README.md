# sudo.fm CLI

Listen to **sudo.fm** instrumental lofi focus radio straight from your terminal.

## Usage

```bash
npx sudo.fm
# or with Bun
bunx sudo.fm
```

### Options

```bash
npx sudo.fm --channel beats     # all | study | rain | night | beats | ambient
npx sudo.fm --live              # deterministic live broadcast synced with everyone
npx sudo.fm --list              # print tracks for the channel
npx sudo.fm --base http://localhost:5173
```

### Keyboard Controls

| Key | Action |
| --- | --- |
| `Space` | Pause / Resume |
| `←` / `→` (`p` / `n`) | Previous / Next track |
| `1` – `6` | Switch channel |
| `L` | Toggle Live broadcast sync |
| `Q` | Quit |

## Requirements

- Node.js 20+ (or Bun)
- One of `mpv`, `ffplay` (FFmpeg), `afplay` (built-in on macOS), or `mpg123`
