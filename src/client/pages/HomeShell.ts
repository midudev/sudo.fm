import { DEFAULT_LANG, LANG_NAMES, LANGS, type Lang } from '../../shared/i18n.ts'
import { MESSAGES } from '../../shared/messages.ts'
import { HOME_PATHS, PAGE_LINKS } from '../../shared/site.ts'
import { PLAY_ICON } from '../radio/iconPaths.ts'
import { html, type Html } from './html.ts'

/**
 * The first screen as HTML, so it shows up before any JavaScript arrives.
 * RadioApp adopts these nodes directly on boot instead of discarding them.
 */
export const renderHomeShellHtml = (trackCount: number, lang: Lang): Html => {
  const t = MESSAGES[lang]
  const brandHref = lang === DEFAULT_LANG ? '/' : HOME_PATHS[lang]
  const links = [
    ...PAGE_LINKS[lang].map(({ path, label }) => html`<a href="${path}">${label}</a>`),
    ...LANGS.filter((other) => other !== lang).map((other) => html`<a href="${HOME_PATHS[other]}" hreflang="${other}" lang="${other}">${LANG_NAMES[other]}</a>`),
  ]
  return html`<div class="viewport" data-crt data-waiting><button type="button" class="start" aria-keyshortcuts="Space"><span class="start-call"><span class="start-title"><svg viewBox="0 0 ${PLAY_ICON.width} ${PLAY_ICON.height}" aria-hidden="true" focusable="false" shape-rendering="crispEdges"><path d="${PLAY_ICON.d}" fill="currentColor"></path></svg>${t.listen}</span><span class="start-hint"><span class="start-keys">${t.clickOrPress}<kbd class="key">${t.spaceKey}</kbd></span><span class="start-touch">${t.tapScreen}</span></span></span></button><div class="hud"><div class="stage"><a class="brand" href="${brandHref}">sudo.fm</a></div><div class="about"><h1 class="about-title">${t.tagline}</h1><p>${t.songCount(trackCount)}</p><nav class="about-links" aria-label="${t.channelsAndSongs}">${links}</nav></div></div></div>`
}
