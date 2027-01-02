import { AMBIENCE_CREDITS } from '../../shared/ambience.ts'
import { artistCredits } from '../../shared/credits.ts'
import { localize } from '../../shared/i18n.ts'
import { MESSAGES } from '../../shared/messages.ts'
import { PAGE_LABELS, type SongsPage as Page } from '../../shared/pages.ts'
import { channelUrl } from '../../shared/site.ts'
import type { PublicTrack } from '../../shared/types.ts'
import { html, type Html } from './html.ts'
import { renderLayout } from './Layout.ts'
import { renderTracks } from './Tracks.ts'

export const renderSongsPage = (page: Page, tracks: readonly PublicTrack[]): Html => {
  const { id, lang } = page
  const labels = PAGE_LABELS[lang]
  const artists = artistCredits(tracks)
  const own = tracks.filter((track) => !artists.some(({ name }) => name === track.artist))

  return renderLayout({
    id,
    lang,
    coverAlt: page.imageAlt,
    heading: page.heading,
    lead: labels.songsLead(tracks.length),
    action: { href: channelUrl('all', lang), label: labels.listenToRadio, nofollow: true },
    children: html`
      ${artists.map(({ name, url }) => {
        const songs = tracks.filter((track) => track.artist === name)
        const licenses = [...new Map(songs.map(({ license, licenseUrl }) => [license, licenseUrl]))]
        return html`
          <section>
            <h2>${name}</h2>
            <p>
              ${labels.songsLicensed(songs.length)}${licenses.map(
                ([license, licenseUrl], index) =>
                  html`<span>${index > 0 ? ', ' : ''}<a href="${licenseUrl}">${license}</a></span>`,
              )}${url ? html`${labels.moreMusicAt}<a href="${url}">${new URL(url).hostname}</a>` : null}.
            </p>
            ${renderTracks({ tracks: songs, lang })}
          </section>
        `
      })}
      ${own.length > 0
        ? html`
            <section>
              <h2>${labels.ownSongs}</h2>
              ${renderTracks({ tracks: own, lang })}
            </section>
          `
        : null}
      <section>
        <h2>${MESSAGES[lang].soundEffects}</h2>
        <p>
          ${AMBIENCE_CREDITS.map(
            (credit, index) =>
              html`<span>${index > 0 ? ', ' : ''}<a href="${credit.sourceUrl}">${credit.label[lang]} (${credit.author})</a> <a href="${credit.licenseUrl}">${localize(credit.license, lang)}</a></span>`,
          )}.
        </p>
        <p>${labels.editsNote}</p>
      </section>
    `,
  })
}
