#!/usr/bin/env node
/**
 * sudo.fm CLI — Listen to instrumental lofi radio directly from your terminal.
 *
 * Usage:
 *   npx sudo.fm [--channel study|rain|night|beats|ambient|all] [--live] [--base https://sudo.fm]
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

const parseArgs = (argv) => {
  const opts = { base: DEFAULT_BASE, channel: 'all', live: false, list: false, help: false }
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]
    if (arg === '-h' || arg === '--help') opts.help = true
    else if (arg === '--live') opts.live = true
    else if (arg === '--list') opts.list = true
    else if ((arg === '-c' || arg === '--channel') && argv[i + 1]) opts.channel = argv[++i]
    else if (arg === '--base' && argv[i + 1]) opts.base = argv[++i].replace(/\/+$/, '')
  }
  return opts
}

const printHelp = () => {
  console.log(`sudo.fm — Lofi focus radio in your terminal

Usage:
  npx sudo.fm [options]

Options:
  -c, --channel <name>   all | study | rain | night | beats | ambient (default: all)
  --live                 Tune into the deterministic live broadcast (synced with everyone)
  --list                 List available tracks for the selected channel and exit
  --base <url>           Custom radio host (default: https://sudo.fm)
  -h, --help             Show this help

Controls while playing:
  Space          Pause / Resume
  n / →          Next track
  p / ←          Previous track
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

const FRAMES = [
  '▁▃▅▇▅▃▁▂▄▆▄▂',
  '▂▅▇▅▃▁▂▄▆▇▆▄',
  '▃▇▅▂▁▃▅▇▆▄▂▁',
  '▄▆▃▁▂▄▆▇▅▃▁▂',
]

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
  let live = opts.live
  let paused = false
  let child = null
  let current = null
  let startedAt = 0
  let offsetBase = 0
  let frameIdx = 0
  const history = []
  const workDir = mkdtempSync(path.join(tmpdir(), 'sudo-fm-'))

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

  const render = () => {
    const eq = paused ? '▁▁▁▁▁▁▁▁▁▁▁▁' : FRAMES[frameIdx % FRAMES.length]
    const elapsed = paused ? offsetBase : offsetBase + (Date.now() - startedAt) / 1000
    const status = paused ? 'PAUSED' : live ? '● LIVE' : '▶ PLAYING'
    const channelTabs = CHANNELS.map((c, idx) =>
      c.id === channel ? `\x1b[7m ${idx + 1}:${c.label} \x1b[0m` : ` ${idx + 1}:${c.label} `,
    ).join(' ')

    const lines = [
      '\x1b[2J\x1b[H',
      '  ┌──────────────────────────────────────────────────────┐',
      `  │  sudo.fm   ${status.padEnd(10)}   ${eq}                   │`,
      '  ├──────────────────────────────────────────────────────┤',
      `  │  ${(current?.title ?? 'Tuning in…').slice(0, 50).padEnd(50)}  │`,
      `  │  ${(current?.artist ?? 'sudo.fm · CC BY 4.0').slice(0, 50).padEnd(50)}  │`,
      `  │  ${`${formatSec(elapsed)} / ${formatSec(current?.duration ?? 0)}`.padEnd(50)}  │`,
      '  └──────────────────────────────────────────────────────┘',
      '',
      `  ${channelTabs}`,
      '',
      '  [Space] Pause  [←/→] Track  [1-6] Channel  [L] Live  [Q] Quit',
    ]
    process.stdout.write(lines.join('\n'))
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
    let cmd = player

    if (player === 'mpv') {
      args = ['--no-video', '--really-quiet', ...(offsetBase > 1 ? [`--start=${Math.floor(offsetBase)}`] : []), url]
    } else if (player === 'ffplay') {
      args = ['-nodisp', '-autoexit', '-loglevel', 'quiet', ...(offsetBase > 1 ? ['-ss', String(Math.floor(offsetBase))] : []), url]
    } else if (player === 'afplay') {
      // macOS afplay needs a local file path.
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
        // Fallback: replay from offset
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

  const cleanup = () => {
    clearInterval(uiTimer)
    stopChild()
    if (process.stdin.isTTY) process.stdin.setRawMode(false)
    try {
      rmSync(workDir, { recursive: true, force: true })
    } catch {
      // Ignore cleanup errors.
    }
    process.stdout.write('\x1b[2J\x1b[HBye from sudo.fm!\n')
    process.exit(0)
  }

  process.on('SIGINT', cleanup)
  process.on('SIGTERM', cleanup)

  if (process.stdin.isTTY) {
    process.stdin.setRawMode(true)
    process.stdin.resume()
    process.stdin.setEncoding('utf8')
    process.stdin.on('data', (key) => {
      if (key === 'q' || key === 'Q' || key === '\u0003') return cleanup()
      if (key === ' ') return togglePause()
      if (key === 'n' || key === 'N' || key === '\u001b[C') return void nextTrack()
      if (key === 'p' || key === 'P' || key === '\u001b[D') return void prevTrack()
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

  const uiTimer = setInterval(() => {
    frameIdx++
    render()
  }, 500)

  await nextTrack()
}

void main()
