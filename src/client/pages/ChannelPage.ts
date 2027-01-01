import type { ChannelPage as Channel } from '../../shared/pages.ts'
import { CATALOG_PATH, channelUrl } from '../../shared/site.ts'
import type { PublicTrack } from '../../shared/types.ts'
import { html, type Html } from './html.ts'
import { coverUrl, renderLayout } from './Layout.ts'
import { renderTracks } from './Tracks.ts'

interface Props {
  page: Channel
  total: number
  highlights: readonly PublicTrack[]
}

export const renderChannelPage = ({ page, total, highlights }: Props): Html =>
  renderLayout({
    path: page.path,
    cover: coverUrl(page.path),
    coverAlt: page.imageAlt,
    heading: page.heading,
    lead: page.lead,
    action: { href: channelUrl(page.vibe), label: 'Escuchar este canal' },
    children: html`
      ${page.sections.map(
        ({ title, text }) => html`
          <section>
            <h2>${title}</h2>
            <p>${text}</p>
          </section>
        `,
      )}
      <section>
        <h2>Algunas canciones del canal</h2>
        <p>
          Hay ${total} en este canal. Toca una para empezar por ella, o mira <a href="${CATALOG_PATH}">la lista completa</a>.
        </p>
        ${renderTracks({ tracks: highlights, showArtist: true })}
      </section>
    `,
  })
