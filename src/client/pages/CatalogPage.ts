import { AMBIENCE_CREDITS } from '../../shared/ambience.ts'
import { artistCredits } from '../../shared/credits.ts'
import { CATALOG_PAGE } from '../../shared/pages.ts'
import { channelUrl } from '../../shared/site.ts'
import type { PublicTrack } from '../../shared/types.ts'
import { html, type Html } from './html.ts'
import { coverUrl, renderLayout } from './Layout.ts'
import { renderTracks } from './Tracks.ts'

export const renderCatalogPage = (tracks: readonly PublicTrack[]): Html => {
  const artists = artistCredits(tracks)
  const own = tracks.filter((track) => !artists.some(({ name }) => name === track.artist))

  return renderLayout({
    path: CATALOG_PAGE.path,
    cover: coverUrl(CATALOG_PAGE.path),
    coverAlt: CATALOG_PAGE.imageAlt,
    heading: CATALOG_PAGE.heading,
    lead: `Las ${tracks.length} canciones que suenan en la radio, con quién las hizo y su licencia. Toca una para empezar por ella.`,
    action: { href: channelUrl('all'), label: 'Escuchar la radio' },
    children: html`
      ${artists.map(({ name, url }) => {
        const songs = tracks.filter((track) => track.artist === name)
        const licenses = [...new Map(songs.map(({ license, licenseUrl }) => [license, licenseUrl]))]
        return html`
          <section>
            <h2>${name}</h2>
            <p>
              ${songs.length} canciones con licencia ${licenses.map(
                ([license, licenseUrl], index) =>
                  html`<span>${index > 0 ? ', ' : ''}<a href="${licenseUrl}">${license}</a></span>`,
              )}${url ? html`. Más música en <a href="${url}">${new URL(url).hostname}</a>` : null}.
            </p>
            ${renderTracks({ tracks: songs })}
          </section>
        `
      })}
      ${own.length > 0
        ? html`
            <section>
              <h2>De la casa</h2>
              ${renderTracks({ tracks: own })}
            </section>
          `
        : null}
      <section>
        <h2>Efectos de sonido</h2>
        <p>
          ${AMBIENCE_CREDITS.map(
            (credit, index) =>
              html`<span>${index > 0 ? ', ' : ''}<a href="${credit.sourceUrl}">${credit.label} (${credit.author})</a> <a href="${credit.licenseUrl}">${credit.license}</a></span>`,
          )}.
        </p>
        <p>En algunas canciones se ha igualado el volumen o recortado el silencio final.</p>
      </section>
    `,
  })
}
