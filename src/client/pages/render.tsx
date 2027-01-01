/** Runs at build time (and in the dev server): turns the pages into HTML. Never part of the client bundle. */
import { renderToStaticMarkup, renderToString } from 'react-dom/server'
import { catalogJsonLd, channelJsonLd, highlightTracks, renderHead } from '../../shared/seo.ts'
import { CATALOG_PAGE, CHANNEL_PAGES, NOT_FOUND_PAGE, type PageRenderer } from '../../shared/pages.ts'
import { filterTracksByVibe } from '../../shared/vibes.ts'
import { CatalogPage } from './CatalogPage.tsx'
import { ChannelPage } from './ChannelPage.tsx'
import { HomeShell } from './HomeShell.tsx'
import { Layout, coverUrl } from './Layout.tsx'

const HIGHLIGHTS = 30

/** The only page that React hydrates. */
export const renderHomeShell: PageRenderer['renderHomeShell'] = (trackCount) =>
  renderToString(<HomeShell trackCount={trackCount} />)

export const renderPages: PageRenderer['renderPages'] = (tracks) => [
  ...CHANNEL_PAGES.map((page) => {
    const total = filterTracksByVibe(tracks, page.vibe).length
    const highlights = highlightTracks(tracks, page.vibe, HIGHLIGHTS)
    return {
      path: page.path,
      head: renderHead(page, channelJsonLd(page, total, highlights)),
      cover: coverUrl(page.path),
      body: renderToStaticMarkup(<ChannelPage page={page} total={total} highlights={highlights} />),
    }
  }),
  {
    path: CATALOG_PAGE.path,
    head: renderHead(CATALOG_PAGE, catalogJsonLd(tracks.length)),
    cover: coverUrl(CATALOG_PAGE.path),
    body: renderToStaticMarkup(<CatalogPage tracks={tracks} />),
  },
  {
    path: '/404',
    head: `<title>${NOT_FOUND_PAGE.title}</title>\n    <meta name="robots" content="noindex" />`,
    cover: coverUrl('/404'),
    body: renderToStaticMarkup(
      <Layout
        cover={coverUrl('/404')}
        coverAlt="La Tierra vista desde la superficie lunar, en pixel art"
        heading={NOT_FOUND_PAGE.heading}
        lead="Esta página no existe o ha cambiado de sitio. La radio sigue en antena."
        action={{ href: '/', label: 'Ir a la radio' }}
      />,
    ),
  },
]
