/** Structured data, sitemap and link previews. Pure: the build writes what these functions return. */
import { DEFAULT_LANG, LANGS, LANG_NAMES, LOCALES, type Lang } from './i18n.ts'
import { HOMES, INDEXED_PAGES, canonicalPath, type ChannelPage, type PageMeta, type SongsPage } from './pages.ts'
import { SITE_NAME, SITE_URL, channelUrl } from './site.ts'
import type { PublicTrack } from './types.ts'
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
  alternateName: ['sudo fm'],
  url: absolute('/'),
  inLanguage: LANGS,
}

const graph = (...nodes: object[]) => ({ '@context': 'https://schema.org', '@graph': nodes })

const breadcrumbs = (page: PageMeta, name: string) => ({
  '@type': 'BreadcrumbList',
  itemListElement: [
    { '@type': 'ListItem', position: 1, name: SITE_NAME, item: absolute(HOMES[page.lang].path) },
    { '@type': 'ListItem', position: 2, name, item: absolute(page.path) },
  ],
})

export const homeJsonLd = (home: PageMeta) =>
  graph(website, {
    '@type': 'WebApplication',
    '@id': `${absolute(home.path)}#app`,
    name: SITE_NAME,
    url: absolute(home.path),
    description: home.description,
    image: absolute(home.image),
    applicationCategory: 'MultimediaApplication',
    operatingSystem: 'Any',
    browserRequirements: 'Requires JavaScript',
    inLanguage: home.lang,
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
    inLanguage: page.lang,
    isPartOf: { '@id': website['@id'] },
    numTracks: total,
    track: highlights.map(recording),
    potentialAction: { '@type': 'ListenAction', target: absolute(channelUrl(page.id, page.lang)) },
  })

export const songsJsonLd = (page: SongsPage, total: number) =>
  graph(website, breadcrumbs(page, page.heading), {
    '@type': 'CollectionPage',
    name: page.heading,
    description: page.description,
    url: absolute(page.path),
    image: absolute(page.image),
    inLanguage: page.lang,
    isPartOf: { '@id': website['@id'] },
    mainEntity: { '@type': 'MusicPlaylist', name: page.heading, numTracks: total },
  })

/** `</script>` inside a string would close the block. */
const serializeJsonLd = (data: object) => JSON.stringify(data).replaceAll('<', '\\u003c')

/** The same page in every language, itself included, and the one for everybody else. */
const alternates = ({ id }: PageMeta): { lang: Lang | 'x-default'; url: string }[] => [
  ...LANGS.map((lang) => ({ lang, url: absolute(canonicalPath(id, lang)) })),
  { lang: 'x-default', url: absolute(canonicalPath(id, DEFAULT_LANG)) },
]

const ogLocale = (lang: Lang) => LOCALES[lang].replace('-', '_')

/** The part of `<head>` that describes the page. */
export const renderHead = (page: PageMeta, jsonLd: object): string => {
  const meta = (key: 'name' | 'property', name: string, content: string) => `<meta ${key}="${name}" content="${escapeHtml(content)}" />`
  return [
    `<title>${escapeHtml(page.title)}</title>`,
    meta('name', 'description', page.description),
    `<link rel="canonical" href="${absolute(page.path)}" />`,
    ...alternates(page).map(({ lang, url }) => `<link rel="alternate" hreflang="${lang}" href="${url}" />`),
    meta('name', 'robots', 'max-image-preview:large'),
    meta('property', 'og:site_name', SITE_NAME),
    meta('property', 'og:type', 'website'),
    meta('property', 'og:locale', ogLocale(page.lang)),
    ...LANGS.filter((lang) => lang !== page.lang).map((lang) => meta('property', 'og:locale:alternate', ogLocale(lang))),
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
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">',
    ...LANGS.flatMap((lang) => INDEXED_PAGES[lang]).map((page) => {
      const links = alternates(page).map(({ lang, url }) => `<xhtml:link rel="alternate" hreflang="${lang}" href="${url}" />`)
      return `  <url><loc>${absolute(page.path)}</loc><lastmod>${lastModified}</lastmod>${links.join('')}</url>`
    }),
    '</urlset>',
    '',
  ].join('\n')

/** A plain summary for assistants that read the site (https://llmstxt.org). */
export const renderLlmsTxt = (): string =>
  [
    `# ${SITE_NAME}`,
    '',
    `> ${HOMES[DEFAULT_LANG].description}`,
    '',
    'The music plays on the home page, in the language of each visitor. Every channel has a page that explains how it sounds.',
    '',
    ...LANGS.flatMap((lang) => [
      `## ${LANG_NAMES[lang]}`,
      '',
      ...INDEXED_PAGES[lang].map((page) => `- [${page.title.replace(` | ${SITE_NAME}`, '')}](${absolute(page.path)}): ${page.description}`),
      '',
    ]),
  ].join('\n')
