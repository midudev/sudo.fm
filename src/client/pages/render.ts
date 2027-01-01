/** Runs at build time (and in the dev server): turns the pages into HTML. Never part of the client bundle. */
import { CATALOG_PAGE, CHANNEL_PAGES, NOT_FOUND_PAGE, type PageRenderer } from '../../shared/pages.ts'
import { catalogJsonLd, channelJsonLd, highlightTracks, renderHead } from '../../shared/seo.ts'
import { filterTracksByVibe } from '../../shared/vibes.ts'
import { renderCatalogPage } from './CatalogPage.ts'
import { renderChannelPage } from './ChannelPage.ts'
import { renderHomeShellHtml } from './HomeShell.ts'
import { coverUrl, renderLayout } from './Layout.ts'

const HIGHLIGHTS = 30

/** Adopted by RadioApp on boot so the first screen appears without waiting for JS. */
export const renderHomeShell: PageRenderer['renderHomeShell'] = (trackCount) =>
  renderHomeShellHtml(trackCount).value

export const renderPages: PageRenderer['renderPages'] = (tracks) => [
  ...CHANNEL_PAGES.map((page) => {
    const total = filterTracksByVibe(tracks, page.vibe).length
    const highlights = highlightTracks(tracks, page.vibe, HIGHLIGHTS)
    return {
      path: page.path,
      head: renderHead(page, channelJsonLd(page, total, highlights)),
      cover: coverUrl(page.path),
      body: renderChannelPage({ page, total, highlights }).value.trim(),
    }
  }),
  {
    path: CATALOG_PAGE.path,
    head: renderHead(CATALOG_PAGE, catalogJsonLd(tracks.length)),
    cover: coverUrl(CATALOG_PAGE.path),
    body: renderCatalogPage(tracks).value.trim(),
  },
  {
    path: '/404',
    head: `<title>${NOT_FOUND_PAGE.title}</title>\n    <meta name="robots" content="noindex" />`,
    cover: coverUrl('/404'),
    body: renderLayout({
      cover: coverUrl('/404'),
      coverAlt: 'La Tierra vista desde la superficie lunar, en pixel art',
      heading: NOT_FOUND_PAGE.heading,
      lead: 'Esta página no existe o ha cambiado de sitio. La radio sigue en antena.',
      action: { href: '/', label: 'Ir a la radio' },
    }).value.trim(),
  },
]
