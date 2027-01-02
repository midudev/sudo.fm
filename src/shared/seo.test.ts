import { describe, expect, it } from 'bun:test'
import { existsSync } from 'node:fs'
import path from 'node:path'
import { LANGS } from './i18n.ts'
import { CHANNEL_PAGES, HOMES, INDEXED_PAGES, SONGS_PAGES } from './pages.ts'
import { channelJsonLd, highlightTracks, homeJsonLd, isoDuration, renderHead, renderLlmsTxt, renderSitemap, songsJsonLd } from './seo.ts'
import { channelUrl, clearRadioParams, PAGE_LINKS, readChannel } from './site.ts'
import type { PublicTrack } from './types.ts'
import { VIBES } from './vibes.ts'

const track = (id: string, overrides: Partial<PublicTrack> = {}): PublicTrack => ({
  id,
  title: id,
  artist: 'Purrple Cat',
  src: `/audio/${id}.mp3`,
  duration: 120,
  createdAt: '2027-01-01',
  genres: ['lofi'],
  moods: [],
  ...overrides,
})

const ALL_PAGES = LANGS.flatMap((lang) => INDEXED_PAGES[lang])

describe('pages', () => {
  it('fit in a search result and repeat nothing', () => {
    for (const { path, title, description } of ALL_PAGES) {
      expect(title.length, `title of ${path}`).toBeLessThanOrEqual(60)
      expect(description.length, `description of ${path}`).toBeGreaterThanOrEqual(110)
      expect(description.length, `description of ${path}`).toBeLessThanOrEqual(160)
    }
    for (const key of ['path', 'title', 'description', 'image'] as const) expect(new Set(ALL_PAGES.map((page) => page[key])).size, key).toBe(ALL_PAGES.length)
  })

  it('are all linked from the home', () => {
    for (const lang of LANGS) expect(PAGE_LINKS[lang].map(({ path }) => path)).toEqual(INDEXED_PAGES[lang].slice(1).map(({ path }) => path))
  })

  it('are the same ones in every language', () => {
    for (const lang of LANGS) expect(PAGE_LINKS[lang].map(({ id }) => id)).toEqual(PAGE_LINKS.en.map(({ id }) => id))
  })

  it('cover every channel', () => {
    for (const lang of LANGS) expect(CHANNEL_PAGES[lang].map(({ id }): string => id).sort()).toEqual(VIBES.map(({ id }) => id).filter((id) => id !== 'all').sort())
  })

  it('have their pictures', () => {
    const file = (name: string) => path.join(import.meta.dirname, '../../public', name)
    for (const page of ALL_PAGES) expect(existsSync(file(page.image)), page.image).toBe(true)
    for (const { id } of PAGE_LINKS.en) expect(existsSync(file(`covers/${id}.webp`)), id).toBe(true)
  })

  it('open the radio on a channel, in any language', () => {
    for (const lang of LANGS) {
      const { searchParams } = new URL(channelUrl('rain', lang), 'https://sudo.fm')
      expect(readChannel(searchParams)).toBe('rain')
      clearRadioParams(searchParams)
      expect(searchParams.size).toBe(0)
    }
    expect(readChannel(new URLSearchParams('utm=x'))).toBeNull()
  })
})

describe('highlightTracks', () => {
  it('puts the best matches first and takes turns between artists', () => {
    const tracks = [
      track('a1', { moods: ['rainy'] }),
      track('a2', { moods: ['rainy', 'cozy'] }),
      track('b1', { artist: 'Kevin MacLeod', moods: ['cozy'] }),
      track('other', { moods: ['upbeat'] }),
    ]
    expect(highlightTracks(tracks, 'rain', 10).map(({ id }) => id)).toEqual(['a2', 'b1', 'a1'])
    expect(highlightTracks(tracks, 'rain', 2)).toHaveLength(2)
  })
})

describe('renderHead', () => {
  it('has one canonical address and escapes the text', () => {
    const head = renderHead({ ...HOMES.en, title: 'Lo-fi "suave" & <lento>' }, homeJsonLd(HOMES.en))
    expect(head).toContain('<title>Lo-fi &quot;suave&quot; &amp; &lt;lento&gt;</title>')
    expect(head).toContain('<link rel="canonical" href="https://sudo.fm/" />')
    expect(head).toContain('<meta property="og:image" content="https://sudo.fm/og/home-en.png" />')
  })

  it('points to the same page in the other languages', () => {
    const links = (head: string) => [...head.matchAll(/hreflang="([^"]+)" href="([^"]+)"/g)].map(([, lang, url]) => [lang, url])
    const home = [['en', 'https://sudo.fm/'], ['es', 'https://sudo.fm/es'], ['x-default', 'https://sudo.fm/']]
    for (const lang of LANGS) expect(links(renderHead(HOMES[lang], {}))).toEqual(home)
    const songs = [['en', 'https://sudo.fm/songs'], ['es', 'https://sudo.fm/canciones'], ['x-default', 'https://sudo.fm/songs']]
    for (const lang of LANGS) expect(links(renderHead(INDEXED_PAGES[lang].at(-1)!, {}))).toEqual(songs)
    expect(renderHead(HOMES.es, {})).toContain('<link rel="canonical" href="https://sudo.fm/es" />')
    expect(renderHead(HOMES.es, {})).toContain('<meta property="og:locale" content="es_ES" />')
  })

  it('never lets the structured data close its own block', () => {
    const page = CHANNEL_PAGES.en[0]!
    const head = renderHead(page, channelJsonLd(page, 1, [track('x', { title: '</script><script>alert(1)' })]))
    expect(head.match(/<\/script>/g)).toHaveLength(1)
    const json = /<script type="application\/ld\+json">(.*)<\/script>/.exec(head)![1]!
    const playlist = JSON.parse(json)['@graph'].at(-1)
    expect(playlist.isPartOf).toEqual({ '@id': 'https://sudo.fm/#website' })
    expect(playlist.track[0]).toMatchObject({ name: '</script><script>alert(1)', duration: 'PT2M0S' })
  })

  it('gives each home a distinct app id and includes image on songs json-ld', () => {
    const enApp = (homeJsonLd(HOMES.en)['@graph'] as { '@id'?: string }[]).at(-1)!
    const esApp = (homeJsonLd(HOMES.es)['@graph'] as { '@id'?: string }[]).at(-1)!
    expect(enApp['@id']).toBe('https://sudo.fm/#app')
    expect(esApp['@id']).toBe('https://sudo.fm/es#app')
    const songs = (songsJsonLd(SONGS_PAGES.en, 10)['@graph'] as { image?: string }[]).at(-1)!
    expect(songs.image).toBe('https://sudo.fm/og/songs-en.png')
  })
})

it('writes durations in ISO 8601', () => {
  expect(isoDuration(189.8)).toBe('PT3M10S')
  expect(isoDuration(59.6)).toBe('PT1M0S')
})

it('lists every page in the sitemap and in llms.txt', () => {
  const sitemap = renderSitemap('2027-01-01')
  const llms = renderLlmsTxt()
  for (const { path } of ALL_PAGES) {
    expect(sitemap).toContain(`<loc>https://sudo.fm${path}</loc><lastmod>2027-01-01</lastmod><xhtml:link`)
    expect(llms).toContain(`(https://sudo.fm${path})`)
  }
})
