/** Runs at build time (and in the dev server): turns the pages into HTML. Never part of the client bundle. */
import { DEFAULT_LANG, LANGS } from '../../shared/i18n.ts'
import { CHANNEL_PAGES, NOT_FOUND, SONGS_PAGES, type PageRenderer, type StaticPage } from '../../shared/pages.ts'
import { channelJsonLd, highlightTracks, renderHead, songsJsonLd } from '../../shared/seo.ts'
import { filterTracksByVibe } from '../../shared/vibes.ts'
import { renderChannelPage } from './ChannelPage.ts'
import { renderHomeShellHtml } from './HomeShell.ts'
import { html } from './html.ts'
import { coverUrl, renderLayout } from './Layout.ts'
import { renderSongsPage } from './SongsPage.ts'

const HIGHLIGHTS = 30

/** Adopted by RadioApp on boot so the first screen appears without waiting for JS. */
export const renderHomeShell: PageRenderer['renderHomeShell'] = (trackCount, lang) => renderHomeShellHtml(trackCount, lang).value

const notFoundPage = (): StaticPage => ({
  path: '/404',
  lang: DEFAULT_LANG,
  head: `<title>${NOT_FOUND.title}</title>\n    <meta name="robots" content="noindex" />`,
  cover: coverUrl('404'),
  body: renderLayout({
    id: '404',
    lang: DEFAULT_LANG,
    coverAlt: NOT_FOUND.coverAlt,
    heading: NOT_FOUND.heading,
    lead: html`${NOT_FOUND.lead}<br /><span lang="es">${NOT_FOUND.leadEs}</span>`,
    action: { href: '/', label: NOT_FOUND.action },
  }).value.trim(),
})

export const renderPages: PageRenderer['renderPages'] = (tracks) => [
  ...LANGS.flatMap((lang): StaticPage[] => {
    const songs = SONGS_PAGES[lang]
    return [
      ...CHANNEL_PAGES[lang].map((page) => {
        const total = filterTracksByVibe(tracks, page.id).length
        const highlights = highlightTracks(tracks, page.id, HIGHLIGHTS)
        return {
          path: page.path,
          lang,
          head: renderHead(page, channelJsonLd(page, total, highlights)),
          cover: coverUrl(page.id),
          body: renderChannelPage({ page, total, highlights }).value.trim(),
        }
      }),
      {
        path: songs.path,
        lang,
        head: renderHead(songs, songsJsonLd(songs, tracks.length)),
        cover: coverUrl('songs'),
        body: renderSongsPage(songs, tracks).value.trim(),
      },
    ]
  }),
  notFoundPage(),
]
