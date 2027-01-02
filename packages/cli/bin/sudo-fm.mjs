#!/usr/bin/env node
/**
 * sudo.fm CLI — Full-screen truecolor pixel-art lofi focus radio in your terminal.
 *
 * Usage:
 *   npx sudo.fm [--channel all|study|rain|night|beats|ambient] [--scene night|aurora|synth|sakura|campfire] [--rain] [--live]
 */
import { spawn, spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'

const DEFAULT_BASE = 'https://sudo.fm'
const CHANNELS = [
  { id: 'all', label: 'All', tags: [] },
  { id: 'study', label: 'Study', tags: ['focus', 'calm', 'study', 'warm', 'chillhop', 'mellow'] },
  { id: 'rain', label: 'Rain', tags: ['rainy', 'piano', 'nostalgic', 'cozy', 'dreamy'] },
  { id: 'night', label: 'Night', tags: ['late-night', 'jazz-hop', 'rhodes', 'jazz', 'nocturnal'] },
  { id: 'beats', label: 'Beats', tags: ['boom-bap', 'hip-hop', 'bossa', 'groove', 'upbeat'] },
  { id: 'ambient', label: 'Ambient', tags: ['ambient', 'piano', 'downtempo', 'dreamy'] },
]

const SCENES = [
  { id: 'night', label: 'Night City', accent: [255, 199, 107], accent2: [148, 122, 255] },
  { id: 'aurora', label: 'Aurora', accent: [107, 235, 185], accent2: [142, 118, 255] },
  { id: 'synth', label: 'Neon Highway', accent: [255, 105, 180], accent2: [90, 220, 255] },
  { id: 'sakura', label: 'Sakura Moon', accent: [255, 168, 200], accent2: [255, 222, 165] },
  { id: 'campfire', label: 'Campfire', accent: [255, 152, 78], accent2: [255, 218, 122] },
]

const parseArgs = (argv) => {
  const opts = { base: DEFAULT_BASE, channel: 'all', scene: null, rain: false, live: false, list: false, help: false }
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]
    if (arg === '-h' || arg === '--help') opts.help = true
    else if (arg === '--live') opts.live = true
    else if (arg === '--rain') opts.rain = true
    else if (arg === '--list') opts.list = true
    else if ((arg === '-c' || arg === '--channel') && argv[i + 1]) opts.channel = argv[++i]
    else if ((arg === '-s' || arg === '--scene') && argv[i + 1]) opts.scene = argv[++i]
    else if (arg === '--base' && argv[i + 1]) opts.base = argv[++i].replace(/\/+$/, '')
  }
  return opts
}

const printHelp = () => {
  console.log(`sudo.fm — Full-screen pixel-art lofi focus radio in your terminal

Usage:
  npx sudo.fm [options]

Options:
  -c, --channel <name>   all | study | rain | night | beats | ambient (default: all)
  -s, --scene <name>     night | aurora | synth | sakura | campfire
  --rain                 Start with animated pixel rain on screen
  --live                 Tune into the deterministic live broadcast (synced with everyone)
  --list                 List available tracks for the selected channel and exit
  --base <url>           Custom radio host (default: https://sudo.fm)
  -h, --help             Show this help

Controls while playing:
  Space          Pause / Resume
  n / →          Next track
  p / ←          Previous track
  s              Cycle full-screen pixel scene
  r              Toggle pixel rain overlay
  1..6           Switch channel (1 All, 2 Study, 3 Rain, 4 Night, 5 Beats, 6 Ambient)
  l              Toggle Live broadcast sync
  q / Ctrl+C     Quit
`)
}

// ── Deterministic live broadcast math (mirrors src/shared/liveRadio.ts) ──
const hashString = (input) => {
  let h = 0x811c9dc5
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }
  return h >>> 0
}

const mulberry32 = (seed) => {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const filterChannel = (tracks, channelId) => {
  const def = CHANNELS.find((c) => c.id === channelId)
  if (!def || def.tags.length === 0) return [...tracks]
  const matched = tracks.filter((t) => {
    const tags = new Set([...(t.genres ?? []), ...(t.moods ?? [])])
    return def.tags.some((tag) => tags.has(tag))
  })
  return matched.length > 0 ? matched : [...tracks]
}

const computeLive = (tracks, channelId, nowMs = Date.now()) => {
  const DAY_MS = 86_400_000
  const pool = filterChannel(tracks, channelId)
    .filter((t) => t.duration > 0)
    .sort((a, b) => a.id.localeCompare(b.id))
  if (pool.length === 0) return null
  const rng = mulberry32(hashString(`sudo.fm:${channelId}:${Math.floor(nowMs / DAY_MS)}`))
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[pool[i], pool[j]] = [pool[j], pool[i]]
  }
  const total = pool.reduce((s, t) => s + t.duration, 0)
  let cursor = ((nowMs % DAY_MS) / 1000) % total
  for (let i = 0; i < pool.length; i++) {
    const track = pool[i]
    if (cursor < track.duration || i === pool.length - 1) {
      return { track, offset: Math.max(0, Math.min(cursor, track.duration - 0.5)) }
    }
    cursor -= track.duration
  }
  return null
}

// ── Color helpers (Truecolor 24-bit with automatic xterm-256 fallback) ──
const TRUECOLOR =
  /truecolor|24bit/i.test(process.env.COLORTERM ?? '') ||
  /iTerm|WezTerm|vscode|ghostty|WarpTerminal|Alacritty|kitty/i.test(process.env.TERM_PROGRAM ?? '') ||
  /kitty|ghostty|alacritty|wezterm/i.test(process.env.TERM ?? '')

const rgbTo256 = (r, g, b) => {
  const ri = Math.round((r / 255) * 5)
  const gi = Math.round((g / 255) * 5)
  const bi = Math.round((b / 255) * 5)
  return 16 + 36 * ri + 6 * gi + bi
}

const fg = (r, g, b) => (TRUECOLOR ? `\x1b[38;2;${r};${g};${b}m` : `\x1b[38;5;${rgbTo256(r, g, b)}m`)
const bg = (r, g, b) => (TRUECOLOR ? `\x1b[48;2;${r};${g};${b}m` : `\x1b[48;5;${rgbTo256(r, g, b)}m`)
const RESET = '\x1b[0m'
const BOLD = '\x1b[1m'
const DIM = '\x1b[2m'

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v)
const lerp = (a, b, k) => a + (b - a) * k
const lerpRgb = (c1, c2, k) => [
  Math.round(lerp(c1[0], c2[0], k)),
  Math.round(lerp(c1[1], c2[1], k)),
  Math.round(lerp(c1[2], c2[2], k)),
]

// ── Full-screen Pixel Canvas (rendered via Unicode half-block '▀') ──
const createCanvas = (w, h) => ({ w, h, data: new Uint8Array(w * h * 3) })

const setPx = (c, x, y, r, g, b) => {
  const ix = x | 0
  const iy = y | 0
  if (ix < 0 || iy < 0 || ix >= c.w || iy >= c.h) return
  const idx = (iy * c.w + ix) * 3
  c.data[idx] = r
  c.data[idx + 1] = g
  c.data[idx + 2] = b
}

const blendPx = (c, x, y, r, g, b, a) => {
  const ix = x | 0
  const iy = y | 0
  if (ix < 0 || iy < 0 || ix >= c.w || iy >= c.h) return
  const idx = (iy * c.w + ix) * 3
  const inv = 1 - a
  c.data[idx] = Math.round(c.data[idx] * inv + r * a)
  c.data[idx + 1] = Math.round(c.data[idx + 1] * inv + g * a)
  c.data[idx + 2] = Math.round(c.data[idx + 2] * inv + b * a)
}

const fillGradV = (c, y0, y1, top, bot) => {
  const span = Math.max(1, y1 - y0 - 1)
  for (let y = Math.max(0, y0); y < Math.min(c.h, y1); y++) {
    const k = clamp((y - y0) / span, 0, 1)
    const r = Math.round(lerp(top[0], bot[0], k))
    const g = Math.round(lerp(top[1], bot[1], k))
    const b = Math.round(lerp(top[2], bot[2], k))
    let idx = y * c.w * 3
    for (let x = 0; x < c.w; x++) {
      c.data[idx++] = r
      c.data[idx++] = g
      c.data[idx++] = b
    }
  }
}

const fillRect = (c, x0, y0, rw, rh, r, g, b) => {
  const xs = Math.max(0, x0 | 0)
  const xe = Math.min(c.w, (x0 + rw) | 0)
  const ys = Math.max(0, y0 | 0)
  const ye = Math.min(c.h, (y0 + rh) | 0)
  for (let y = ys; y < ye; y++) {
    let idx = (y * c.w + xs) * 3
    for (let x = xs; x < xe; x++) {
      c.data[idx++] = r
      c.data[idx++] = g
      c.data[idx++] = b
    }
  }
}

const drawStars = (c, horizon, t, count = 48) => {
  for (let i = 0; i < count; i++) {
    const sx = (i * 73 + 19) % c.w
    const sy = (i * 41 + 7) % Math.max(1, horizon - 4)
    const twinkle = 0.45 + 0.55 * Math.sin(t * (1.4 + (i % 5) * 0.4) + i * 2.1)
    if (twinkle > 0.55) {
      const bright = Math.round(160 + twinkle * 95)
      blendPx(c, sx, sy, bright, bright - 6, Math.min(255, bright + 12), twinkle * 0.9)
    }
  }
}

const drawRainOverlay = (c, t) => {
  const drops = Math.max(24, Math.floor((c.w * c.h) / 90))
  for (let i = 0; i < drops; i++) {
    const speed = 18 + (i % 7) * 4
    const x = (((i * 37 + Math.floor(t * (speed * 0.25))) % (c.w + 16)) + c.w + 16) % (c.w + 16) - 8
    const y = ((i * 23 + Math.floor(t * speed)) % (c.h + 8)) - 4
    blendPx(c, x, y, 165, 200, 245, 0.42)
    blendPx(c, x - 1, y + 1, 140, 178, 232, 0.28)
  }
}

// ── 5 Full-Screen Procedural Pixel Art Scenes ──

const paintNightCity = (c, t) => {
  const horizon = Math.round(c.h * 0.72)
  fillGradV(c, 0, horizon, [12, 10, 32], [44, 28, 78])
  fillGradV(c, horizon, c.h, [18, 15, 42], [9, 8, 22])
  drawStars(c, horizon, t, 55)

  // Moon with soft glow
  const mx = Math.round(c.w * 0.76)
  const my = Math.round(horizon * 0.3)
  const mr = Math.max(3, Math.round(Math.min(c.w, c.h) * 0.08))
  for (let dy = -mr * 2; dy <= mr * 2; dy++) {
    for (let dx = -mr * 2; dx <= mr * 2; dx++) {
      const dist = Math.hypot(dx, dy)
      if (dist <= mr) setPx(c, mx + dx, my + dy, 252, 244, 214)
      else if (dist <= mr * 2) blendPx(c, mx + dx, my + dy, 210, 195, 255, (1 - (dist - mr) / mr) * 0.22)
    }
  }

  // Far + near city skyline
  let x = 0
  let bi = 0
  while (x < c.w) {
    const bw = 5 + ((bi * 7 + 3) % 8)
    const bh = Math.round(horizon * (0.22 + (((bi * 19 + 5) % 10) / 10) * 0.42))
    const topY = horizon - bh
    const shade = 14 + (bi % 3) * 5
    fillRect(c, x, topY, bw, bh, shade, shade - 2, shade + 16)

    // Rooftop antenna beacon
    if (bi % 4 === 0 && bh > 10) {
      const blink = Math.sin(t * 2.5 + bi) > 0.2
      setPx(c, x + (bw >> 1), topY - 1, 60, 50, 80)
      setPx(c, x + (bw >> 1), topY - 2, blink ? 255 : 90, blink ? 80 : 30, blink ? 95 : 40)
    }

    // Lit windows
    for (let wy = topY + 2; wy < horizon - 1; wy += 3) {
      for (let wx = x + 1; wx < x + bw - 1; wx += 2) {
        const h = (wx * 31 + wy * 17 + bi * 13) % 11
        if (h < 4) {
          const warm = h === 0 ? [255, 212, 128] : h === 1 ? [255, 174, 102] : [168, 214, 255]
          const flicker = h === 2 && Math.sin(t * 0.8 + wx + wy) > 0.92 ? 0.5 : 1
          setPx(c, wx, wy, Math.round(warm[0] * flicker), Math.round(warm[1] * flicker), Math.round(warm[2] * flicker))
        }
      }
    }
    x += bw + 1
    bi++
  }

  // Shimmering water reflection
  for (let y = horizon; y < c.h; y++) {
    const ry = horizon - 1 - Math.min(horizon - 1, Math.floor((y - horizon) * 1.4))
    const wave = Math.round(Math.sin(t * 2.6 + y * 0.7) * 1.4)
    for (let px = 0; px < c.w; px++) {
      const sx = clamp(px + wave, 0, c.w - 1)
      const sIdx = (ry * c.w + sx) * 3
      const fade = 0.34 * (1 - (y - horizon) / Math.max(1, c.h - horizon))
      blendPx(c, px, y, c.data[sIdx], c.data[sIdx + 1], c.data[sIdx + 2], fade)
    }
  }
}

const paintAurora = (c, t) => {
  const horizon = Math.round(c.h * 0.7)
  fillGradV(c, 0, horizon, [7, 11, 28], [16, 30, 56])
  fillGradV(c, horizon, c.h, [10, 22, 42], [6, 12, 26])
  drawStars(c, horizon, t, 60)

  // Flowing aurora borealis ribbons
  for (let x = 0; x < c.w; x++) {
    const nx = x / Math.max(1, c.w)
    const center1 = horizon * (0.36 + 0.14 * Math.sin(nx * 6.5 + t * 0.7) + 0.08 * Math.cos(nx * 11 - t * 0.45))
    const center2 = horizon * (0.48 + 0.12 * Math.cos(nx * 5.2 - t * 0.55))
    for (let y = 2; y < horizon; y++) {
      const d1 = Math.abs(y - center1)
      if (d1 < 10) {
        const k = (1 - d1 / 10) * (0.55 + 0.45 * Math.sin(nx * 14 + t * 1.3))
        const col = lerpRgb([72, 245, 178], [90, 195, 255], clamp((y - center1 + 10) / 20, 0, 1))
        blendPx(c, x, y, col[0], col[1], col[2], k * 0.65)
      }
      const d2 = Math.abs(y - center2)
      if (d2 < 8) {
        const k = (1 - d2 / 8) * (0.5 + 0.5 * Math.cos(nx * 10 - t * 1.1))
        const col = lerpRgb([155, 110, 255], [75, 235, 195], clamp((y - center2 + 8) / 16, 0, 1))
        blendPx(c, x, y, col[0], col[1], col[2], k * 0.45)
      }
    }
  }

  // Mountain silhouettes + snow caps
  for (let x = 0; x < c.w; x++) {
    const peak =
      Math.sin(x * 0.09 + 0.5) * 6 +
      Math.sin(x * 0.21 + 2.1) * 3.5 +
      Math.cos(x * 0.05) * 4
    const top = Math.round(horizon - 6 - Math.max(0, peak))
    for (let y = top; y < horizon; y++) {
      const snow = y - top < 2 && peak > 4
      setPx(c, x, y, snow ? 175 : 14, snow ? 205 : 22, snow ? 228 : 40)
    }
  }

  // Frozen lake reflection
  for (let y = horizon; y < c.h; y++) {
    const ry = clamp(horizon - 1 - (y - horizon), 0, horizon - 1)
    for (let x = 0; x < c.w; x++) {
      const sx = clamp(x + Math.round(Math.sin(t * 2 + y * 0.8)), 0, c.w - 1)
      const idx = (ry * c.w + sx) * 3
      blendPx(c, x, y, c.data[idx], c.data[idx + 1], c.data[idx + 2], 0.42)
    }
  }
}

const paintSynth = (c, t) => {
  const horizon = Math.round(c.h * 0.56)
  fillGradV(c, 0, horizon, [22, 10, 48], [168, 42, 110])
  fillGradV(c, horizon, c.h, [28, 10, 52], [10, 6, 24])
  drawStars(c, Math.round(horizon * 0.6), t, 40)

  // Retro sliced sun
  const cx = Math.round(c.w * 0.5)
  const cy = horizon - 1
  const r = Math.max(5, Math.round(Math.min(c.w * 0.22, horizon * 0.72)))
  for (let dy = -r; dy <= 0; dy++) {
    const y = cy + dy
    if (y < 0) continue
    // Horizontal scanline slices on lower half of sun
    const rel = (dy + r) / r
    if (rel > 0.55 && Math.floor(y + t * 1.5) % 3 === 0) continue
    const col = lerpRgb([255, 224, 105], [255, 72, 145], rel)
    const halfW = Math.round(Math.sqrt(Math.max(0, r * r - dy * dy)) * 1.35)
    for (let dx = -halfW; dx <= halfW; dx++) setPx(c, cx + dx, y, col[0], col[1], col[2])
  }

  // Horizon glow line
  for (let x = 0; x < c.w; x++) blendPx(c, x, horizon, 255, 110, 195, 0.85)

  // Animated scrolling perspective neon grid
  const depthRows = Math.max(1, c.h - horizon)
  const scroll = (t * 2.4) % 1
  for (let y = horizon + 1; y < c.h; y++) {
    const ny = (y - horizon) / depthRows
    const z = 1 / Math.max(0.08, ny)
    const isHLine = ((z * 0.85 + scroll) % 1) < 0.14
    for (let x = 0; x < c.w; x++) {
      const nx = (x - cx) / Math.max(1, c.w * 0.5)
      const gx = Math.abs((nx * z * 0.45) % 1)
      const isVLine = gx < 0.06 || gx > 0.94
      if (isHLine || isVLine) {
        const col = isHLine ? [255, 78, 190] : [75, 215, 255]
        blendPx(c, x, y, col[0], col[1], col[2], clamp(0.25 + ny * 0.65, 0.2, 0.9))
      }
    }
  }
}

const paintSakura = (c, t) => {
  const horizon = Math.round(c.h * 0.68)
  fillGradV(c, 0, horizon, [20, 14, 44], [88, 44, 92])
  fillGradV(c, horizon, c.h, [42, 24, 58], [14, 10, 28])
  drawStars(c, horizon, t, 36)

  // Warm moon
  const mx = Math.round(c.w * 0.5)
  const my = Math.round(horizon * 0.42)
  const mr = Math.max(4, Math.round(Math.min(c.w, c.h) * 0.11))
  for (let dy = -mr; dy <= mr; dy++) {
    for (let dx = -mr; dx <= mr; dx++) {
      if (dx * dx + dy * dy <= mr * mr) setPx(c, mx + dx, my + dy, 255, 236, 206)
    }
  }

  // Crimson torii gate silhouette in the water
  const gw = Math.max(14, Math.round(c.w * 0.18))
  const gh = Math.max(10, Math.round(horizon * 0.45))
  const gx = mx - (gw >> 1)
  const gy = horizon - gh + 2
  const crimson = [188, 48, 66]
  const darkRed = [125, 28, 44]
  fillRect(c, gx - 2, gy, gw + 4, 2, ...crimson)
  fillRect(c, gx, gy + 3, gw, 2, ...darkRed)
  fillRect(c, gx + 3, gy + 2, 2, gh, ...crimson)
  fillRect(c, gx + gw - 5, gy + 2, 2, gh, ...crimson)

  // Water reflection
  for (let y = horizon; y < c.h; y++) {
    const ry = clamp(horizon - 1 - (y - horizon), 0, horizon - 1)
    const wave = Math.round(Math.sin(t * 2 + y * 0.9))
    for (let x = 0; x < c.w; x++) {
      const idx = (ry * c.w + clamp(x + wave, 0, c.w - 1)) * 3
      blendPx(c, x, y, c.data[idx], c.data[idx + 1], c.data[idx + 2], 0.45)
    }
  }

  // Drifting sakura petals across the full screen
  const petals = Math.max(22, Math.floor(c.w * 0.35))
  for (let i = 0; i < petals; i++) {
    const px = ((i * 53 + t * (4 + (i % 4))) % (c.w + 6)) - 3
    const py = ((i * 29 + t * (2.5 + (i % 3)) + Math.sin(t * 2 + i) * 2) % (c.h + 4)) - 2
    setPx(c, px, py, 255, 182, 210)
    if (i % 3 === 0) blendPx(c, px + 1, py, 255, 215, 232, 0.7)
  }
}

const paintCampfire = (c, t) => {
  const ground = Math.round(c.h * 0.76)
  fillGradV(c, 0, ground, [10, 12, 28], [26, 20, 44])
  fillGradV(c, ground, c.h, [22, 16, 28], [12, 9, 18])
  drawStars(c, ground, t, 65)

  // Pine silhouettes along the sides
  for (let i = 0; i < c.w; i += 9) {
    if (Math.abs(i - c.w * 0.5) < c.w * 0.18) continue
    const th = 8 + ((i * 13) % 10)
    for (let dy = 0; dy < th; dy++) {
      const half = Math.floor((dy / th) * 4)
      fillRect(c, i - half, ground - th + dy, half * 2 + 1, 1, 12, 18, 26)
    }
  }

  // Warm radial firelight
  const fx = Math.round(c.w * 0.5)
  const fy = ground + 1
  const pulse = 0.88 + 0.12 * Math.sin(t * 7.5)
  const rad = Math.max(12, Math.round(Math.min(c.w * 0.32, c.h * 0.55) * pulse))
  for (let y = Math.max(0, fy - rad); y < Math.min(c.h, fy + rad * 0.6); y++) {
    for (let x = Math.max(0, fx - rad); x <= Math.min(c.w - 1, fx + rad); x++) {
      const d = Math.hypot((x - fx) * 0.75, y - fy)
      if (d < rad) {
        const k = Math.pow(1 - d / rad, 2) * 0.65
        blendPx(c, x, y, 255, 138, 52, k)
      }
    }
  }

  // Campfire flames + logs
  fillRect(c, fx - 5, fy, 11, 2, 72, 42, 28)
  for (let dy = 0; dy < 7; dy++) {
    const sway = Math.round(Math.sin(t * 9 + dy * 0.9))
    const w = Math.max(1, 5 - Math.floor(dy * 0.7))
    const col = dy < 2 ? [255, 240, 155] : dy < 4 ? [255, 168, 62] : [235, 86, 44]
    fillRect(c, fx - (w >> 1) + sway, fy - 1 - dy, w, 1, col[0], col[1], col[2])
  }

  // Rising glowing embers
  for (let i = 0; i < 16; i++) {
    const age = (t * (0.45 + (i % 4) * 0.12) + i * 0.37) % 1
    const ex = fx + Math.round(Math.sin(t * 2.5 + i * 1.7) * (3 + age * 10))
    const ey = Math.round(fy - 4 - age * (ground * 0.7))
    blendPx(c, ex, ey, 255, 190, 90, (1 - age) * 0.95)
  }
}

const PAINTERS = {
  night: paintNightCity,
  aurora: paintAurora,
  synth: paintSynth,
  sakura: paintSakura,
  campfire: paintCampfire,
}

// ── System audio player detection ──
const hasBin = (bin) => spawnSync(process.platform === 'win32' ? 'where' : 'which', [bin], { stdio: 'ignore' }).status === 0

const detectPlayer = () => {
  if (hasBin('mpv')) return 'mpv'
  if (hasBin('ffplay')) return 'ffplay'
  if (process.platform === 'darwin' && hasBin('afplay')) return 'afplay'
  if (hasBin('mpg123')) return 'mpg123'
  return null
}

const formatSec = (s) => {
  const whole = Math.max(0, Math.floor(s))
  const m = Math.floor(whole / 60)
  const sec = whole % 60
  return `${m}:${String(sec).padStart(2, '0')}`
}

const fitText = (text, max) => {
  if (max <= 0) return ''
  if (text.length <= max) return text
  return max <= 1 ? text.slice(0, max) : `${text.slice(0, max - 1)}…`
}

const EQ_BLOCKS = ['▁', '▂', '▃', '▄', '▅', '▆', '▇', '█']

/** Converts a pixel canvas into `rows` ANSI lines using half-block '▀' (or ' ' when top == bottom). */
const renderCanvasLines = (c) => {
  const rows = c.h >> 1
  const lines = []
  for (let row = 0; row < rows; row++) {
    const yTop = row * 2
    const yBot = yTop + 1
    let line = ''
    let prevTop = -1
    let prevBot = -1
    for (let x = 0; x < c.w; x++) {
      const iT = (yTop * c.w + x) * 3
      const iB = (yBot * c.w + x) * 3
      const rT = c.data[iT]
      const gT = c.data[iT + 1]
      const bT = c.data[iT + 2]
      const rB = c.data[iB]
      const gB = c.data[iB + 1]
      const bB = c.data[iB + 2]
      const keyT = (rT << 16) | (gT << 8) | bT
      const keyB = (rB << 16) | (gB << 8) | bB
      if (keyT === keyB) {
        if (keyB !== prevBot) {
          line += bg(rB, gB, bB)
          prevBot = keyB
        }
        line += ' '
        continue
      }
      if (keyT !== prevTop) {
        line += fg(rT, gT, bT)
        prevTop = keyT
      }
      if (keyB !== prevBot) {
        line += bg(rB, gB, bB)
        prevBot = keyB
      }
      line += '▀'
    }
    lines.push(line + RESET)
  }
  return lines
}

const main = async () => {
  const opts = parseArgs(process.argv.slice(2))
  if (opts.help) {
    printHelp()
    return
  }

  const catalogUrl = `${opts.base}/catalog.json`
  let data
  try {
    const res = await fetch(catalogUrl)
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    data = await res.json()
  } catch (err) {
    console.error(`Could not load catalog from ${catalogUrl}: ${err instanceof Error ? err.message : String(err)}`)
    process.exit(1)
  }

  const allTracks = Array.isArray(data?.tracks) ? data.tracks : []
  if (allTracks.length === 0) {
    console.error('No playable tracks found in catalog.')
    process.exit(1)
  }

  if (opts.list) {
    const pool = filterChannel(allTracks, opts.channel)
    for (const t of pool) {
      console.log(`${t.title}${t.artist ? ` — ${t.artist}` : ''} (${formatSec(t.duration)})`)
    }
    return
  }

  const player = detectPlayer()
  if (!player) {
    console.error('No audio player found. Install mpv or ffmpeg (ffplay), or listen at https://sudo.fm')
    process.exit(1)
  }

  let channel = CHANNELS.some((c) => c.id === opts.channel) ? opts.channel : 'all'
  let sceneIdx = opts.scene ? Math.max(0, SCENES.findIndex((s) => s.id === opts.scene)) : Math.floor(Math.random() * SCENES.length)
  let raining = opts.rain || channel === 'rain'
  let live = opts.live
  let paused = false
  let child = null
  let current = null
  let startedAt = 0
  let offsetBase = 0
  let canvas = null
  let cleanedUp = false
  const history = []
  const workDir = mkdtempSync(path.join(tmpdir(), 'sudo-fm-'))
  const t0 = performance.now()

  const resolveSrc = (src) => (src.startsWith('http') ? src : `${opts.base}${src}`)

  const stopChild = () => {
    if (!child) return
    const proc = child
    child = null
    proc.removeAllListeners('exit')
    try {
      proc.kill('SIGTERM')
    } catch {
      // Ignore already exited.
    }
  }

  // Enter full-screen alternate screen buffer (zero scrollback pollution!)
  const enterFullscreen = () => {
    process.stdout.write('\x1b[?1049h\x1b[?25l\x1b[?7l\x1b[2J\x1b[H')
  }

  const leaveFullscreen = () => {
    process.stdout.write(`${RESET}\x1b[?7h\x1b[?25h\x1b[?1049l`)
  }

  const render = () => {
    if (cleanedUp || process.stdout.writableNeedDrain) return
    const cols = Math.max(32, process.stdout.columns || 80)
    const rows = Math.max(12, process.stdout.rows || 24)
    const hudRows = 6
    const topRows = 1
    const sceneRows = Math.max(4, rows - hudRows - topRows)
    const sceneH = sceneRows * 2
    const t = (performance.now() - t0) / 1000
    const sceneDef = SCENES[sceneIdx]
    const [ar, ag, ab] = sceneDef.accent

    if (!canvas || canvas.w !== cols || canvas.h !== sceneH) {
      canvas = createCanvas(cols, sceneH)
    }

    PAINTERS[sceneDef.id](canvas, t)
    if (raining) drawRainOverlay(canvas, t)

    // ── Top status bar (1 row, exact width = cols) ──
    const statusLabel = paused ? '|| PAUSED' : live ? '● LIVE' : '▶ PLAYING'
    const statusColor = paused ? [185, 175, 195] : live ? [255, 115, 140] : [ar, ag, ab]
    const leftLen = 10 + statusLabel.length
    const rightRaw = `${raining ? '/// Rain · ' : ''}${sceneDef.label} `
    const rightFitted = fitText(rightRaw, Math.max(0, cols - leftLen - 1))
    const topGap = Math.max(0, cols - leftLen - rightFitted.length)
    const topLine =
      `${bg(14, 11, 28)}${BOLD}${fg(246, 239, 226)} sudo.fm ${RESET}` +
      `${bg(14, 11, 28)} ${fg(...statusColor)}${statusLabel}` +
      `${' '.repeat(topGap)}` +
      `${fg(196, 183, 171)}${rightFitted}${RESET}`

    // ── Animated full-screen pixel scene ──
    const sceneLines = renderCanvasLines(canvas)

    // ── Bottom HUD (6 rows, fixed height, exact width = cols) ──
    const hudBg = bg(13, 11, 24)
    const elapsed = paused ? offsetBase : offsetBase + (Date.now() - startedAt) / 1000
    const duration = current?.duration || 0
    const ratio = duration > 0 ? clamp(elapsed / duration, 0, 1) : 0

    // Row 1: Full-width animated gradient equalizer wave
    let eqLine = `${hudBg} `
    const eqW = Math.max(1, cols - 2)
    for (let i = 0; i < eqW; i++) {
      const k = i / Math.max(1, eqW - 1)
      const col = lerpRgb(sceneDef.accent, sceneDef.accent2, k)
      const amp = paused
        ? 0.08
        : 0.15 +
          0.35 * Math.abs(Math.sin(t * 3.8 + i * 0.22)) +
          0.3 * Math.abs(Math.sin(t * 6.1 - i * 0.13)) +
          0.2 * Math.abs(Math.cos(t * 2.2 + i * 0.45))
      const ch = EQ_BLOCKS[Math.min(EQ_BLOCKS.length - 1, Math.floor(amp * EQ_BLOCKS.length))]
      eqLine += `${fg(col[0], col[1], col[2])}${ch}`
    }
    eqLine += ` ${RESET}`

    // Row 2: Track title + elapsed / duration
    const timeStr = fitText(`${formatSec(elapsed)} / ${formatSec(duration)}`, Math.max(0, cols - 4))
    const titleStr = fitText(current?.title ?? 'Tuning in…', Math.max(0, cols - timeStr.length - 5))
    const titlePad = Math.max(0, cols - 4 - titleStr.length - timeStr.length)
    const titleLine =
      `${hudBg}  ${BOLD}${fg(246, 239, 226)}${titleStr}${RESET}` +
      `${hudBg}${' '.repeat(titlePad)}${fg(196, 183, 171)}${timeStr}  ${RESET}`

    // Row 3: Artist + CC BY 4.0 badge
    const credit = fitText('CC BY 4.0 · sudo.fm', Math.max(0, cols - 4))
    const artistStr = fitText(current?.artist ?? 'sudo.fm', Math.max(0, cols - credit.length - 5))
    const artistPad = Math.max(0, cols - 4 - artistStr.length - credit.length)
    const artistLine =
      `${hudBg}  ${fg(196, 183, 171)}${artistStr}` +
      `${' '.repeat(artistPad)}${DIM}${fg(145, 134, 168)}${credit}  ${RESET}`

    // Row 4: Full-width progress bar
    const barW = Math.max(8, cols - 4)
    const filled = Math.round(ratio * barW)
    const progressLine =
      `${hudBg}  ${fg(ar, ag, ab)}${'━'.repeat(filled)}` +
      `${fg(62, 54, 92)}${'─'.repeat(Math.max(0, barW - filled))}  ${RESET}`

    // Row 5: Channel switcher pills
    let chUsed = 2
    let chLine = `${hudBg}  `
    for (let i = 0; i < CHANNELS.length; i++) {
      const c = CHANNELS[i]
      const label = ` ${i + 1}:${c.label} `
      if (chUsed + label.length + 1 > cols - 1) break
      if (c.id === channel) {
        chLine += `${bg(ar, ag, ab)}${fg(13, 11, 24)}${BOLD}${label}${RESET}${hudBg} `
      } else {
        chLine += `${fg(172, 160, 192)}${label}${hudBg} `
      }
      chUsed += label.length + 1
    }
    chLine += `${' '.repeat(Math.max(0, cols - chUsed))}${RESET}`

    // Row 6: Hotkey legend
    const helpRaw = '  [Space] Pause  [←/→] Track  [S] Scene  [R] Rain  [1-6] Ch  [L] Live  [Q] Quit'
    const helpFitted = fitText(helpRaw, cols)
    const helpLine = `${hudBg}${fg(128, 118, 152)}${helpFitted}${' '.repeat(Math.max(0, cols - helpFitted.length))}${RESET}`

    const frame = [topLine, ...sceneLines, eqLine, titleLine, artistLine, progressLine, chLine, helpLine].join('\n')
    // Synchronized output eliminates flicker while keeping the cursor pinned at (1,1).
    process.stdout.write(`\x1b[?2026h\x1b[H${frame}\x1b[?2026l`)
  }

  const pickNextTrack = () => {
    if (live) return computeLive(allTracks, channel)
    const pool = filterChannel(allTracks, channel)
    const candidates = pool.filter((t) => t.id !== current?.id)
    const pick = (candidates.length > 0 ? candidates : pool)[Math.floor(Math.random() * (candidates.length || pool.length))]
    return { track: pick, offset: 0 }
  }

  const playEntry = async (entry) => {
    stopChild()
    current = entry.track
    offsetBase = entry.offset ?? 0
    startedAt = Date.now()
    paused = false
    render()

    const url = resolveSrc(entry.track.src)
    let args
    const cmd = player

    if (player === 'mpv') {
      args = ['--no-video', '--really-quiet', ...(offsetBase > 1 ? [`--start=${Math.floor(offsetBase)}`] : []), url]
    } else if (player === 'ffplay') {
      args = ['-nodisp', '-autoexit', '-loglevel', 'quiet', ...(offsetBase > 1 ? ['-ss', String(Math.floor(offsetBase))] : []), url]
    } else if (player === 'afplay') {
      const res = await fetch(url)
      const buf = Buffer.from(await res.arrayBuffer())
      const ext = path.extname(new URL(url).pathname) || '.m4a'
      const file = path.join(workDir, `${entry.track.id}${ext}`)
      writeFileSync(file, buf)
      args = [file]
    } else {
      args = ['-q', url]
    }

    const proc = spawn(cmd, args, { stdio: 'ignore' })
    child = proc
    proc.on('exit', (code) => {
      if (child !== proc) return
      child = null
      if (code === 0 && !paused) void nextTrack()
    })
  }

  const nextTrack = async () => {
    if (current) history.push(current)
    const entry = pickNextTrack()
    if (entry) await playEntry(entry)
  }

  const prevTrack = async () => {
    const prev = history.pop()
    if (prev) await playEntry({ track: prev, offset: 0 })
  }

  const togglePause = () => {
    if (!child || !current) return
    if (paused) {
      try {
        child.kill('SIGCONT')
      } catch {
        // Ignore
      }
      startedAt = Date.now()
      paused = false
    } else {
      offsetBase += (Date.now() - startedAt) / 1000
      try {
        child.kill('SIGSTOP')
      } catch {
        stopChild()
      }
      paused = true
    }
    render()
  }

  let uiTimer
  const cleanup = () => {
    if (cleanedUp) return
    cleanedUp = true
    clearInterval(uiTimer)
    stopChild()
    if (process.stdin.isTTY) process.stdin.setRawMode(false)
    leaveFullscreen()
    try {
      rmSync(workDir, { recursive: true, force: true })
    } catch {
      // Ignore cleanup errors.
    }
    process.exit(0)
  }

  process.on('SIGINT', cleanup)
  process.on('SIGTERM', cleanup)
  process.on('uncaughtException', (err) => {
    if (!cleanedUp) {
      leaveFullscreen()
      cleanedUp = true
    }
    console.error(err)
    process.exit(1)
  })
  process.stdout.on('resize', render)

  enterFullscreen()

  if (process.stdin.isTTY) {
    process.stdin.setRawMode(true)
    process.stdin.resume()
    process.stdin.setEncoding('utf8')
    process.stdin.on('data', (key) => {
      if (key === 'q' || key === 'Q' || key === '\u0003') return cleanup()
      if (key === ' ') return togglePause()
      if (key === 'n' || key === 'N' || key === '\u001b[C') return void nextTrack()
      if (key === 'p' || key === 'P' || key === '\u001b[D') return void prevTrack()
      if (key === 's' || key === 'S') {
        sceneIdx = (sceneIdx + 1) % SCENES.length
        return render()
      }
      if (key === 'r' || key === 'R') {
        raining = !raining
        return render()
      }
      if (key === 'l' || key === 'L') {
        live = !live
        return void nextTrack()
      }
      const num = Number(key)
      if (num >= 1 && num <= CHANNELS.length) {
        channel = CHANNELS[num - 1].id
        return void nextTrack()
      }
    })
  }

  uiTimer = setInterval(render, 100) // ~10 FPS: smooth lo-fi pixel animation with low terminal overhead.
  await nextTrack()
}

void main()
