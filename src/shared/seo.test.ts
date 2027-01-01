import { describe, expect, it } from 'bun:test'
import { existsSync } from 'node:fs'
import path from 'node:path'
import { CHANNEL_PAGES, HOME, INDEXED_PAGES } from './pages.ts'
import { channelJsonLd, highlightTracks, homeJsonLd, isoDuration, renderHead, renderLlmsTxt, renderSitemap } from './seo.ts'
import { PAGE_LINKS } from './site.ts'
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

describe('pages', () => {
  it('fit in a search result and repeat nothing', () => {
    for (const { path, title, description } of INDEXED_PAGES) {
      expect(title.length, `title of ${path}`).toBeLessThanOrEqual(60)
      expect(description.length, `description of ${path}`).toBeGreaterThanOrEqual(110)
      expect(description.length, `description of ${path}`).toBeLessThanOrEqual(160)
    }
    expect(new Set(INDEXED_PAGES.map((page) => page.title)).size).toBe(INDEXED_PAGES.length)
    expect(new Set(INDEXED_PAGES.map((page) => page.description)).size).toBe(INDEXED_PAGES.length)
  })

  it('are all linked from the home', () => {
    expect(PAGE_LINKS.map(({ path }) => path)).toEqual(INDEXED_PAGES.slice(1).map(({ path }) => path))
  })

  it('cover every channel', () => {
    expect(CHANNEL_PAGES.map(({ vibe }) => vibe).sort()).toEqual(VIBES.map(({ id }) => id).filter((id) => id !== 'all').sort())
  })

  it('have their pictures', () => {
    const file = (name: string) => path.join(import.meta.dirname, '../../public', name)
    for (const page of INDEXED_PAGES) expect(existsSync(file(page.image)), page.image).toBe(true)
    for (const { path } of PAGE_LINKS) expect(existsSync(file(`covers${path}.webp`)), path).toBe(true)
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
    const head = renderHead({ ...HOME, title: 'Lo-fi "suave" & <lento>' }, homeJsonLd())
    expect(head).toContain('<title>Lo-fi &quot;suave&quot; &amp; &lt;lento&gt;</title>')
    expect(head).toContain('<link rel="canonical" href="https://sudo.fm/" />')
    expect(head).toContain('<meta property="og:image" content="https://sudo.fm/og/home.png" />')
  })

  it('never lets the structured data close its own block', () => {
    const page = CHANNEL_PAGES[0]!
    const head = renderHead(page, channelJsonLd(page, 1, [track('x', { title: '</script><script>alert(1)' })]))
    expect(head.match(/<\/script>/g)).toHaveLength(1)
    const json = /<script type="application\/ld\+json">(.*)<\/script>/.exec(head)![1]!
    expect(JSON.parse(json)['@graph'].at(-1).track[0]).toMatchObject({ name: '</script><script>alert(1)', duration: 'PT2M0S' })
  })
})

it('writes durations in ISO 8601', () => {
  expect(isoDuration(189.8)).toBe('PT3M10S')
  expect(isoDuration(59.6)).toBe('PT1M0S')
})

it('lists every page in the sitemap and in llms.txt', () => {
  const sitemap = renderSitemap('2027-01-01')
  const llms = renderLlmsTxt()
  for (const { path } of INDEXED_PAGES) {
    expect(sitemap).toContain(`<loc>https://sudo.fm${path}</loc><lastmod>2027-01-01</lastmod>`)
    expect(llms).toContain(`(https://sudo.fm${path})`)
  }
})
