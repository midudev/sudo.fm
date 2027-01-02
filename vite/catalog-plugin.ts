/**
 * Bridges `catalog/tracks.json` + `audio/` with the app:
 *
 * - `virtual:catalog` exposes ONLY playable tracks (approved + active) to the
 *   client bundle, packed and with public fields only. Pending tracks never ship.
 * - On build, copies the audio of playable tracks into the client output so
 *   they are deployed as Workers Static Assets. Pending audio is not deployed.
 * - In dev, serves `/audio/*` from `audio/` with HTTP Range support.
 *
 * To serve audio from somewhere else (e.g. R2, see README) set
 * AUDIO_BASE_URL at build time and skip the copy with SKIP_AUDIO_COPY=1.
 */
import { createReadStream } from 'node:fs'
import { copyFile, mkdir, readFile, stat } from 'node:fs/promises'
import path from 'node:path'
import type { Plugin, ResolvedConfig } from 'vite'
import { AUDIO_FILE_PATTERN, isPlayable, parseCatalog, toPublicTrack } from '../src/shared/catalog.ts'
import { packCatalog } from '../src/shared/catalogCodec.ts'
import { artistCredits } from '../src/shared/credits.ts'
import type { Track } from '../src/shared/types.ts'

const VIRTUAL_ID = 'virtual:catalog'
const RESOLVED_ID = `\0${VIRTUAL_ID}`
/** Workers Static Assets per-file limit. */
export const MAX_ASSET_BYTES = 25 * 1024 * 1024

const MIME: Record<string, string> = { '.mp3': 'audio/mpeg', '.m4a': 'audio/mp4', '.ogg': 'audio/ogg' }

export const catalogPlugin = (): Plugin => {
  let config: ResolvedConfig
  const root = () => config.root
  const catalogPath = () => path.join(root(), 'catalog', 'tracks.json')
  const audioDir = () => path.join(root(), 'audio')
  const audioBase = process.env.AUDIO_BASE_URL ?? '/audio/'

  const readCatalog = async (): Promise<Track[]> => parseCatalog(JSON.parse(await readFile(catalogPath(), 'utf8')))

  return {
    name: 'sudo-fm:catalog',

    configResolved(resolved) {
      config = resolved
    },

    resolveId(id) {
      return id === VIRTUAL_ID ? RESOLVED_ID : undefined
    },

    async load(id) {
      if (id !== RESOLVED_ID) return undefined
      this.addWatchFile(catalogPath())
      const tracks = (await readCatalog()).filter(isPlayable).map((track) => toPublicTrack(track, audioBase))
      return [
        `import { unpackCatalog } from '/src/shared/catalogCodec.ts'`,
        `export const tracks = unpackCatalog(${JSON.stringify(packCatalog(tracks, audioBase))})`,
        `export const credits = ${JSON.stringify(artistCredits(tracks))}`,
      ].join('\n')
    },

    configureServer(server) {
      server.watcher.add(catalogPath())
      server.watcher.on('change', (file) => {
        if (path.resolve(file) !== catalogPath()) return
        const mod = server.environments.client.moduleGraph.getModuleById(RESOLVED_ID)
        if (mod) server.environments.client.moduleGraph.invalidateModule(mod)
        server.ws.send({ type: 'full-reload' })
      })

      server.middlewares.use('/catalog.json', async (req, res, next) => {
        if ((req.url ?? '') !== '' && (req.url ?? '') !== '/') return next()
        try {
          const tracks = (await readCatalog()).filter(isPlayable).map((track) => toPublicTrack(track, audioBase))
          res.setHeader('Content-Type', 'application/json; charset=utf-8')
          res.setHeader('Access-Control-Allow-Origin', '*')
          res.end(JSON.stringify({ tracks, credits: artistCredits(tracks) }))
        } catch (error) {
          next(error)
        }
      })

      server.middlewares.use('/audio', async (req, res, next) => {
        const name = decodeURIComponent((req.url ?? '').split('?')[0]!.replace(/^\/+/, ''))
        if (!AUDIO_FILE_PATTERN.test(name)) return next()
        const file = path.join(audioDir(), name)
        let size: number
        try {
          size = (await stat(file)).size
        } catch {
          return next()
        }

        res.setHeader('Accept-Ranges', 'bytes')
        res.setHeader('Content-Type', MIME[path.extname(name)] ?? 'application/octet-stream')
        res.setHeader('Cache-Control', 'no-cache')

        let start = 0
        let end = size - 1
        const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range ?? '')
        if (range && (range[1] || range[2])) {
          if (range[1]) {
            start = Number(range[1])
            end = range[2] ? Math.min(Number(range[2]), size - 1) : size - 1
          } else {
            start = Math.max(0, size - Number(range[2]))
          }
          if (start > end || start >= size) {
            res.statusCode = 416
            res.setHeader('Content-Range', `bytes */${size}`)
            return res.end()
          }
          res.statusCode = 206
          res.setHeader('Content-Range', `bytes ${start}-${end}/${size}`)
        }
        res.setHeader('Content-Length', String(end - start + 1))
        if (req.method === 'HEAD') return res.end()
        createReadStream(file, { start, end }).pipe(res)
      })
    },

    async generateBundle() {
      if (this.environment.name !== 'client') return
      const tracks = (await readCatalog()).filter(isPlayable).map((track) => toPublicTrack(track, audioBase))
      this.emitFile({
        type: 'asset',
        fileName: 'catalog.json',
        source: JSON.stringify({ tracks, credits: artistCredits(tracks) }),
      })
    },

    async writeBundle(options) {
      if (this.environment.name !== 'client' || process.env.SKIP_AUDIO_COPY === '1') return
      const outDir = path.join(options.dir ?? path.join(root(), config.build.outDir), 'audio')
      const tracks = (await readCatalog()).filter(isPlayable)
      await mkdir(outDir, { recursive: true })
      for (const track of tracks) {
        const source = path.join(audioDir(), track.file)
        const info = await stat(source).catch(() => null)
        if (!info) this.error(`Track "${track.id}" is approved and active but audio/${track.file} does not exist.`)
        if (info.size > MAX_ASSET_BYTES) {
          this.error(`audio/${track.file} is ${(info.size / 1048576).toFixed(1)} MiB; Workers Static Assets allow 25 MiB per file. See README → "Audio en R2".`)
        }
        await copyFile(source, path.join(outDir, track.file))
      }
      this.info(`copied ${tracks.length} playable track(s) to ${path.relative(root(), outDir)}`)
    },
  }
}
