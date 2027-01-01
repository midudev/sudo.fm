import { LANG_NAMES, LANGS } from '../../shared/i18n.ts'
import { HOME_PATHS, PAGE_LINKS } from '../../shared/site.ts'
import { el } from '../lib/dom.ts'
import { lang, t } from '../lib/i18n.ts'

/** What this is, for somebody who just arrived. It leaves when the music starts. */
export const createStartAbout = (trackCount: number): HTMLDivElement =>
  el(
    'div',
    { className: 'about' },
    el('h1', { className: 'about-title' }, t.tagline),
    el('p', null, t.songCount(trackCount)),
    el(
      'nav',
      { className: 'about-links', 'aria-label': t.channelsAndSongs },
      ...PAGE_LINKS[lang].map(({ path, label }) => el('a', { href: path }, label)),
      ...LANGS.filter((other) => other !== lang).map((other) => el('a', { href: HOME_PATHS[other], hreflang: other, lang: other }, LANG_NAMES[other])),
    ),
  )
