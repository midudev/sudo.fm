import { PAGE_LINKS } from '../../shared/site.ts'
import { PLAY_ICON } from '../radio/iconPaths.ts'
import { html, type Html } from './html.ts'

/**
 * The first screen as HTML, so it shows up before any JavaScript arrives.
 * RadioApp adopts these nodes directly on boot instead of discarding them.
 */
export const renderHomeShellHtml = (trackCount: number): Html => html`<div class="viewport" data-crt data-waiting><button type="button" class="start" aria-keyshortcuts="Space"><span class="start-call"><span class="start-title"><svg viewBox="0 0 ${PLAY_ICON.width} ${PLAY_ICON.height}" aria-hidden="true" focusable="false" shape-rendering="crispEdges"><path d="${PLAY_ICON.d}" fill="currentColor"></path></svg>Escuchar</span><span class="start-hint"><span class="start-keys">Haz clic o pulsa <kbd class="key">espacio</kbd></span><span class="start-touch">Toca la pantalla</span></span></span></button><div class="hud"><div class="stage"><a class="brand" href="/">sudo.fm</a></div><div class="about"><h1 class="about-title">Radio lo-fi para estudiar y trabajar</h1><p>${trackCount} canciones instrumentales, sin voces ni anuncios.</p><nav class="about-links" aria-label="Canales y canciones">${PAGE_LINKS.map(({ path, label }) => html`<a href="${path}">${label}</a>`)}</nav></div></div></div>`
