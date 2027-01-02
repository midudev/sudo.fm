import { PAGE_LABELS, type ChannelPage as Channel } from '../../shared/pages.ts'
import { channelUrl, pagePath } from '../../shared/site.ts'
import type { PublicTrack } from '../../shared/types.ts'
import { html, type Html } from './html.ts'
import { renderLayout } from './Layout.ts'
import { renderPixelArt } from './pixelArt.ts'
import { renderTracks } from './Tracks.ts'

interface Props {
  page: Channel
  total: number
  highlights: readonly PublicTrack[]
}

export const renderChannelPage = ({ page, total, highlights }: Props): Html => {
  const { id, lang } = page
  const labels = PAGE_LABELS[lang]
  return renderLayout({
    id,
    lang,
    coverAlt: page.imageAlt,
    heading: page.heading,
    lead: page.lead,
    action: { href: channelUrl(id, lang), label: labels.listenToChannel, nofollow: true },
    children: html`
      ${page.features.map(
        ({ icon, title, detail }) => html`
          <section class="feature">
            ${renderPixelArt(icon)}
            <h2>${title}</h2>
            <p>${detail}</p>
          </section>
        `,
      )}
      <section>
        <h2>${labels.someSongs}</h2>
        <p>
          ${labels.channelSongs(total)}<a href="${pagePath('songs', lang)}">${labels.fullList}</a>.
        </p>
        ${renderTracks({ tracks: highlights, lang, showArtist: true })}
      </section>
    `,
  })
}
