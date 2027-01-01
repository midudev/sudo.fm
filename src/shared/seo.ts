/** Structured data, sitemap and link previews. Pure: the build writes what these functions return. */
import type { PublicTrack } from './types.ts'
import { CATALOG_PAGE, HOME, INDEXED_PAGES, type ChannelPage, type PageMeta } from './pages.ts'
import { SITE_NAME, SITE_URL, channelUrl } from './site.ts'
import { VIBES, trackMatchesVibe, type VibeId } from './vibes.ts'

const absolute = (path: string) => `${SITE_URL}${path}`

const ENTITIES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }
const escapeHtml = (text: string) => text.replace(/[&<>"]/g, (char) => ENTITIES[char]!)

/** 189.8 → "PT3M10S" */
export const isoDuration = (seconds: number): string => {
  const total = Math.round(seconds)
  return `PT${Math.floor(total / 60)}M${total % 60}S`
}

/**
 * The tracks that say the most about a channel: the ones with more of its
 * tags, taking turns between artists so a prolific one does not fill the list.
 */
export const highlightTracks = <T extends Pick<PublicTrack, 'artist' | 'genres' | 'moods'>>(tracks: readonly T[], vibe: VibeId, count: number): T[] => {
  const tags = VIBES.find(({ id }) => id === vibe)?.tags ?? []
  const affinity = (track: T) => tags.filter((tag) => track.genres.includes(tag) || track.moods.includes(tag)).length
  const byArtist = new Map<string, T[]>()
  for (const track of tracks.filter((t) => trackMatchesVibe(t, vibe)).sort((a, b) => affinity(b) - affinity(a))) {
    const key = track.artist ?? ''
    const list = byArtist.get(key)
    if (list) list.push(track)
    else byArtist.set(key, [track])
  }
  const picked: T[] = []
  const queues = [...byArtist.values()]
  while (picked.length < count && queues.some((queue) => queue.length > 0)) {
    for (const queue of queues) {
      const track = queue.shift()
      if (track && picked.length < count) picked.push(track)
    }
  }
  return picked
}

const website = {
  '@type': 'WebSite',
  '@id': `${SITE_URL}/#website`,
  name: SITE_NAME,
  alternateName: ['sudo fm', 'pixeltune'],
  url: absolute('/'),
  inLanguage: 'es',
}

const graph = (...nodes: object[]) => ({ '@context': 'https://schema.org', '@graph': nodes })

const breadcrumbs = (page: PageMeta, name: string) => ({
  '@type': 'BreadcrumbList',
  itemListElement: [
    { '@type': 'ListItem', position: 1, name: SITE_NAME, item: absolute('/') },
    { '@type': 'ListItem', position: 2, name, item: absolute(page.path) },
  ],
})

export const homeJsonLd = () =>
  graph(website, {
    '@type': 'WebApplication',
    '@id': `${SITE_URL}/#app`,
    name: SITE_NAME,
    url: absolute('/'),
    description: HOME.description,
    image: absolute(HOME.image),
    applicationCategory: 'MultimediaApplication',
    operatingSystem: 'Any',
    browserRequirements: 'Requires JavaScript',
    inLanguage: 'es',
    isAccessibleForFree: true,
    offers: { '@type': 'Offer', price: 0, priceCurrency: 'EUR' },
    isPartOf: { '@id': website['@id'] },
  })

const recording = (track: PublicTrack) => ({
  '@type': 'MusicRecording',
  name: track.title,
  duration: isoDuration(track.duration),
  ...(track.artist === undefined ? {} : { byArtist: { '@type': 'MusicGroup', name: track.artist } }),
  ...(track.licenseUrl === undefined ? {} : { license: track.licenseUrl }),
})

export const channelJsonLd = (page: ChannelPage, total: number, highlights: readonly PublicTrack[]) =>
  graph(website, breadcrumbs(page, page.heading), {
    '@type': 'MusicPlaylist',
    name: page.heading,
    description: page.description,
    url: absolute(page.path),
    image: absolute(page.image),
    inLanguage: 'es',
    numTracks: total,
    track: highlights.map(recording),
    potentialAction: { '@type': 'ListenAction', target: absolute(channelUrl(page.vibe)) },
  })

export const catalogJsonLd = (total: number) =>
  graph(website, breadcrumbs(CATALOG_PAGE, CATALOG_PAGE.heading), {
    '@type': 'CollectionPage',
    name: CATALOG_PAGE.heading,
    description: CATALOG_PAGE.description,
    url: absolute(CATALOG_PAGE.path),
    inLanguage: 'es',
    isPartOf: { '@id': website['@id'] },
    mainEntity: { '@type': 'MusicPlaylist', name: CATALOG_PAGE.heading, numTracks: total },
  })

/** `</script>` inside a string would close the block. */
const serializeJsonLd = (data: object) => JSON.stringify(data).replaceAll('<', '\\u003c')

/** The part of `<head>` that describes the page. */
export const renderHead = (page: PageMeta, jsonLd: object): string => {
  const meta = (key: 'name' | 'property', name: string, content: string) => `<meta ${key}="${name}" content="${escapeHtml(content)}" />`
  return [
    `<title>${escapeHtml(page.title)}</title>`,
    meta('name', 'description', page.description),
    `<link rel="canonical" href="${absolute(page.path)}" />`,
    meta('name', 'robots', 'max-image-preview:large'),
    meta('property', 'og:site_name', SITE_NAME),
    meta('property', 'og:type', 'website'),
    meta('property', 'og:locale', 'es_ES'),
    meta('property', 'og:url', absolute(page.path)),
    meta('property', 'og:title', page.title),
    meta('property', 'og:description', page.description),
    meta('property', 'og:image', absolute(page.image)),
    meta('property', 'og:image:type', 'image/png'),
    meta('property', 'og:image:width', '1200'),
    meta('property', 'og:image:height', '630'),
    meta('property', 'og:image:alt', page.imageAlt),
    meta('name', 'twitter:card', 'summary_large_image'),
    `<script type="application/ld+json">${serializeJsonLd(jsonLd)}</script>`,
  ].join('\n    ')
}

/** `lastModified` is the day the catalog changed, which is what changes in these pages. */
export const renderSitemap = (lastModified: string): string =>
  [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...INDEXED_PAGES.map(({ path }) => `  <url><loc>${absolute(path)}</loc><lastmod>${lastModified}</lastmod></url>`),
    '</urlset>',
    '',
  ].join('\n')

/** A plain summary for assistants that read the site (https://llmstxt.org). */
export const renderLlmsTxt = (): string =>
  [
    `# ${SITE_NAME}`,
    '',
    `> ${HOME.description}`,
    '',
    'La música se escucha en la portada. Cada canal tiene una página que explica cómo suena.',
    '',
    '## Páginas',
    '',
    ...INDEXED_PAGES.map((page) => `- [${page.title.replace(` | ${SITE_NAME}`, '')}](${absolute(page.path)}): ${page.description}`),
    '',
  ].join('\n')
