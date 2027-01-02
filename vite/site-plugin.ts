/**
 * Everything that reaches a visitor or a search engine before JavaScript:
 *
 * - The radio is written once per language (`en.html`, `es.html`), with its
 *   metadata and the start screen already rendered and the styles inside: the
 *   first paint needs a single request. The Worker picks one for `/`.
 * - Channel pages, the songs and `404.html` are plain HTML, without scripts.
 * - `sitemap.xml` and `llms.txt` come from the same list of pages.
 * - A small script in the radio chooses the scene and asks for its files.
 * - `_headers` allows exactly those inline styles and that script in the CSP, by hash.
 *
 * In dev the pages are rendered on every request.
 */
import { createHash } from 'node:crypto'
import { readFile, writeFile } from 'node:fs/promises'
import type { IncomingHttpHeaders } from 'node:http'
import path from 'node:path'
import { build, runnerImport, type Plugin, type ResolvedConfig, type Rolldown } from 'vite'
import { isPlayable, parseCatalog, toPublicTrack } from '../src/shared/catalog.ts'
import { DEFAULT_LANG, LANGS, pickLang, type Lang } from '../src/shared/i18n.ts'
import { MESSAGES } from '../src/shared/messages.ts'
import { HOMES, type PageRenderer, type StaticPage } from '../src/shared/pages.ts'
import { homeJsonLd, renderHead, renderLlmsTxt, renderSitemap } from '../src/shared/seo.ts'
import type { BootScene, GlowModule } from '../src/shared/sceneBag.ts'
import { HOME_PATHS, PAGE_LINKS } from '../src/shared/site.ts'

const PAGES_CSS = '/src/client/styles/pages.css'
/** Covers up to this size are inlined as data URIs; larger covers use a high-priority preload so HTML stays fast and covers stay cacheable. */
const MAX_INLINE_COVER_BYTES = 12 * 1024
/** The rest of the app, loaded by the entry point. */
const APP_MODULE = '/src/client/app.ts'
/** Goes inside the HTML: see the file. */
const BOOT_SCRIPT = '/src/client/boot.ts'
const SEO_COMMENT = /<!-- seo:.*?-->/
const ROOT = '<div id="root"></div>'
const MANIFESTS: Record<Lang, string> = { en: '/manifest.webmanifest', es: '/manifest.es.webmanifest' }

/** Fails the build instead of shipping a page with a piece missing. */
const replaceOnce = (html: string, target: string | RegExp, replacement: string): string => {
  if (typeof target === 'string' ? !html.includes(target) : !target.test(html)) throw new Error(`index.html: could not find ${target}`)
  return html.replace(target, () => replacement)
}

/** Replaces every occurrence and fails if none matched. */
const replaceAllStrict = (text: string, target: string, replacement: string): string => {
  if (!text.includes(target)) throw new Error(`_headers: could not find ${target}`)
  return text.replaceAll(target, replacement)
}

/** Renders a lightweight OBS overlay or embeddable widget shell from the base radio HTML. */
const renderModePage = (baseHtml: string, mode: 'obs' | 'embed', title: string): string => {
  const withMode = replaceOnce(baseHtml, '<html lang="en">', `<html lang="en" data-mode="${mode}">`)
  const withMeta = replaceOnce(withMode, SEO_COMMENT, `<title>${title}</title>\n    <meta name="robots" content="noindex" />`)
  return mode === 'obs'
    ? withMeta.replace('<div id="scene" class="scene" data-waiting></div>', '')
    : withMeta.replace('<div id="scene" class="scene" data-waiting></div>', '<div id="scene" class="scene"></div>')
}

/** `index.html` is written in the default language. */
const localizeHome = (html: string, lang: Lang): string => {
  const swaps: [string | RegExp, string][] = [
    ['<html lang="en">', `<html lang="${lang}">`],
    [SEO_COMMENT, renderHead(HOMES[lang], homeJsonLd(HOMES[lang]))],
    [MANIFESTS.en, MANIFESTS[lang]],
    [/<noscript>.*?<\/noscript>/, `<noscript>${MESSAGES[lang].noScript}</noscript>`],
  ]
  return swaps.reduce((page, [target, replacement]) => replaceOnce(page, target, replacement), html)
}

const pageHtml = ({ lang, head, body }: StaticPage, styles: string) => `<!doctype html>
<html lang="${lang}">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
    ${head}
    <meta name="theme-color" content="#0d0b18" />
    <meta name="color-scheme" content="dark" />
    <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
    <link rel="apple-touch-icon" href="/artwork-192.png" />
    <link rel="manifest" href="${MANIFESTS[lang]}" />
    <link rel="preload" href="/fonts/geist-pixel-latin.woff2" as="font" type="font/woff2" crossorigin />
    <link rel="preload" href="/fonts/geist-mono-400-latin.woff2" as="font" type="font/woff2" crossorigin />
    ${styles}
  </head>
  <body>${body}</body>
</html>
`

export const sitePlugin = (): Plugin => {
  let config: ResolvedConfig
  const styleHashes = new Set<string>()
  const scriptHashes = new Set<string>()

  const cspHash = (source: string) => `'sha256-${createHash('sha256').update(source).digest('base64')}'`

  const readTracks = async () => {
    const catalog = parseCatalog(JSON.parse(await readFile(path.join(config.root, 'catalog', 'tracks.json'), 'utf8')))
    return catalog.filter(isPlayable)
  }

  /** Runs a module of the client here. */
  const load = async <T>(file: string): Promise<T> => {
    const { module } = await runnerImport<T>(path.join(config.root, file), { root: config.root, configFile: false, logLevel: 'error' })
    return module
  }
  const loadRenderer = () => load<PageRenderer>('src/client/pages/render.ts')

  /** Small covers ride inside the HTML; larger covers preload with high priority so `<h1>` parses in the first packet and `/covers/*` stays cached. */
  const prepareCover = async (page: StaticPage): Promise<StaticPage> => {
    const raw = await readFile(path.join(config.publicDir, page.cover))
    if (raw.byteLength <= MAX_INLINE_COVER_BYTES) {
      return { ...page, body: replaceOnce(page.body, `src="${page.cover}"`, `src="data:image/webp;base64,${raw.toString('base64')}"`) }
    }
    const preload = `<link rel="preload" href="${page.cover}" as="image" type="image/webp" fetchpriority="high" />`
    return { ...page, head: `${page.head}\n    ${preload}` }
  }

  const inlineStyles = (asset: Rolldown.OutputAsset): string => {
    const css = String(asset.source).trim()
    styleHashes.add(cspHash(css))
    return `<style>${css}</style>`
  }

  /** `file` and everything it imports. */
  const withImports = (chunks: Rolldown.OutputChunk[], file: string, found = new Set<string>()): Set<string> => {
    if (found.has(file)) return found
    found.add(file)
    for (const next of chunks.find((chunk) => chunk.fileName === file)?.imports ?? []) withImports(chunks, next, found)
    return found
  }

  const inlineBootScript = async (chunks: Rolldown.OutputChunk[], app: Rolldown.OutputChunk, isLinked: (file: string) => boolean): Promise<string> => {
    const chunkTable: string[] = []
    const chunkIndex = new Map<string, number>()
    const intern = (name: string): number => {
      const existing = chunkIndex.get(name)
      if (existing !== undefined) return existing
      const next = chunkTable.length
      chunkTable.push(name)
      chunkIndex.set(name, next)
      return next
    }
    const missingFiles = (chunk: Rolldown.OutputChunk) =>
      [...withImports(chunks, chunk.fileName)].filter((file) => !isLinked(file)).map((file) => intern(path.basename(file)))
    const { glows } = await load<GlowModule>('src/client/radio/scenes/glow.ts')
    const scenes = glows.map(([id, glow]): [string, BootScene] => {
      const chunk = chunks.find((c) => c.facadeModuleId?.endsWith(`/radio/scenes/${id}.ts`))
      if (!chunk) throw new Error(`The scene "${id}" has no file of its own in the client build`)
      return [id, { files: missingFiles(chunk), glow }]
    })
    const appFiles = missingFiles(app)
    const audioBase = process.env.AUDIO_BASE_URL ?? ''
    const audioOrigin = /^https?:\/\//.test(audioBase) ? new URL(audioBase).origin : ''
    const result = (await build({
      root: config.root,
      configFile: false,
      logLevel: 'error',
      define: {
        BOOT_CHUNKS: JSON.stringify(chunkTable),
        BOOT_SCENES: JSON.stringify(Object.fromEntries(scenes)),
        BOOT_APP_FILES: JSON.stringify(appFiles),
        BOOT_AUDIO_ORIGIN: JSON.stringify(audioOrigin),
      },
      build: {
        write: false,
        target: config.build.target,
        rolldownOptions: { input: path.join(config.root, BOOT_SCRIPT), output: { format: 'iife' } },
      },
    })) as Rolldown.RolldownOutput
    const script = result.output[0].code.trim()
    scriptHashes.add(cspHash(script))
    return `<script>${script}</script>`
  }

  return {
    name: 'sudo-fm:site',
    enforce: 'post',

    configResolved(resolved) {
      config = resolved
    },

    configureServer(server) {
      const paths = new Set(LANGS.flatMap((lang) => PAGE_LINKS[lang]).map((page) => page.path))
      const homeLang = (pathname: string, headers: IncomingHttpHeaders): Lang | undefined =>
        pathname === '/' ? pickLang({ cookie: headers.cookie, acceptLanguage: headers['accept-language'] }) : LANGS.find((lang) => HOME_PATHS[lang] === pathname)
      server.middlewares.use(async (req, res, next) => {
        const pathname = (req.url ?? '').split('?')[0]!
        if (pathname === '/obs' || pathname === '/embed' || pathname === '/dev/scenes') {
          try {
            const raw = await readFile(path.join(config.root, 'index.html'), 'utf8')
            const html =
              pathname === '/obs'
                ? renderModePage(raw, 'obs', 'OBS Overlay | sudo.fm')
                : pathname === '/embed'
                  ? renderModePage(raw, 'embed', 'sudo.fm')
                  : replaceOnce(
                      replaceOnce(raw, '<html lang="en">', '<html lang="en" data-mode="dev-scenes">'),
                      SEO_COMMENT,
                      '<title>Scene Sandbox | sudo.fm</title>',
                    )
            res.setHeader('Content-Type', 'text/html; charset=utf-8')
            res.end(await server.transformIndexHtml(req.url!, html))
            return
          } catch (error) {
            next(error)
            return
          }
        }
        const lang = homeLang(pathname, req.headers)
        if (!lang && !paths.has(pathname)) return next()
        try {
          if (lang) {
            const html = localizeHome(await readFile(path.join(config.root, 'index.html'), 'utf8'), lang)
            res.setHeader('Content-Type', 'text/html; charset=utf-8')
            res.end(await server.transformIndexHtml(req.url!, html))
            return
          }
          const { renderPages } = await loadRenderer()
          const page = renderPages((await readTracks()).map((track) => toPublicTrack(track))).find((p) => p.path === pathname)!
          res.setHeader('Content-Type', 'text/html; charset=utf-8')
          res.end(pageHtml(page, `<link rel="stylesheet" href="${PAGES_CSS}" />`))
        } catch (error) {
          next(error)
        }
      })
    },

    buildStart() {
      if (config.command !== 'build' || this.environment.name !== 'client') return
      this.emitFile({ type: 'chunk', id: path.join(config.root, PAGES_CSS), name: 'pages' })
    },

    generateBundle: {
      order: 'post',
      async handler(_options, bundle) {
        if (this.environment.name !== 'client') return
        const index = bundle['index.html']
        if (index?.type !== 'asset') this.error('index.html is missing from the client build')
        let html = String(index.source)

        // ── Styles: critical CSS inside each page, deferred app CSS stays cached in /assets/ ──
        const sheets = Object.values(bundle).filter((file) => file.type === 'asset' && file.fileName.endsWith('.css')) as Rolldown.OutputAsset[]
        const link = /<link rel="stylesheet"[^>]*href="\/([^"]+\.css)"[^>]*>/.exec(html)
        const homeSheet = sheets.find((sheet) => sheet.fileName === link?.[1])
        const pagesSheet = sheets.find((sheet) => sheet !== homeSheet && /(?:^|\/)pages-[^/]+\.css$/.test(sheet.fileName))
        if (!link || !homeSheet || !pagesSheet) this.error(`expected critical radio and pages stylesheets, got ${sheets.map((s) => s.fileName).join(', ')}`)
        html = replaceOnce(html, link[0], inlineStyles(homeSheet))
        const pageStyles = inlineStyles(pagesSheet)
        delete bundle[homeSheet.fileName]
        delete bundle[pagesSheet.fileName]

        // ── Scripts: the app is a dynamic import, so the browser would find out about it late ──
        const chunks = Object.values(bundle).filter((file) => file.type === 'chunk')
        for (const chunk of chunks) {
          // A stylesheet leaves an empty script behind.
          if (chunk.facadeModuleId?.endsWith('.css')) delete bundle[chunk.fileName]
        }
        const app = chunks.find((chunk) => chunk.facadeModuleId?.endsWith(APP_MODULE))
        if (!app) this.error(`${APP_MODULE} is missing from the client build`)
        const isLinked = (file: string) => html.includes(`/${file}"`)
        const baseWithoutBoot = html
        html = replaceOnce(html, '</head>', `  ${await inlineBootScript(chunks, app, isLinked)}\n  </head>`)

        // ── Pages ──
        const catalog = await readTracks()
        const tracks = catalog.map((track) => toPublicTrack(track))
        const { renderHomeShell, renderPages } = await loadRenderer()
        // Without tracks the radio is off air, and there is nothing to start.
        const renderHome = (lang: Lang) => {
          const page = localizeHome(html, lang)
          return tracks.length === 0 ? page : replaceOnce(page, ROOT, `<div id="root">${renderHomeShell(tracks.length, lang)}</div>`)
        }
        index.source = renderHome(DEFAULT_LANG)
        for (const lang of LANGS) this.emitFile({ type: 'asset', fileName: `${HOME_PATHS[lang].slice(1)}.html`, source: renderHome(lang) })
        this.emitFile({ type: 'asset', fileName: 'obs.html', source: renderModePage(baseWithoutBoot, 'obs', 'OBS Overlay | sudo.fm') })
        this.emitFile({ type: 'asset', fileName: 'embed.html', source: renderModePage(html, 'embed', 'sudo.fm') })
        for (const page of renderPages(tracks)) {
          this.emitFile({ type: 'asset', fileName: `${page.path.slice(1)}.html`, source: pageHtml(await prepareCover(page), pageStyles) })
        }

        const lastModified = catalog.map((track) => track.approvedAt ?? track.createdAt).sort().at(-1) ?? new Date().toISOString()
        this.emitFile({ type: 'asset', fileName: 'sitemap.xml', source: renderSitemap(lastModified.slice(0, 10)) })
        this.emitFile({ type: 'asset', fileName: 'llms.txt', source: renderLlmsTxt() })
      },
    },

    async writeBundle(options) {
      if (this.environment.name !== 'client') return
      const file = path.join(options.dir ?? config.build.outDir, '_headers')
      const headers = await readFile(file, 'utf8')
      const withStyles = replaceAllStrict(headers, "style-src 'self'", `style-src 'self' ${[...styleHashes].join(' ')}`)
      await writeFile(file, replaceAllStrict(withStyles, "script-src 'self'", `script-src 'self' ${[...scriptHashes].join(' ')}`))
    },
  }
}
