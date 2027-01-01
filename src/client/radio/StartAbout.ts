import { PAGE_LINKS } from '../../shared/site.ts'
import { el } from '../lib/dom.ts'

/** What this is, for somebody who just arrived. It leaves when the music starts. */
export const createStartAbout = (trackCount: number): HTMLDivElement =>
  el(
    'div',
    { className: 'about' },
    el('h1', { className: 'about-title' }, 'Radio lo-fi para estudiar y trabajar'),
    el('p', null, `${trackCount} canciones instrumentales, sin voces ni anuncios.`),
    el(
      'nav',
      { className: 'about-links', 'aria-label': 'Canales y canciones' },
      ...PAGE_LINKS.map(({ path, label }) => el('a', { href: path }, label)),
    ),
  )
