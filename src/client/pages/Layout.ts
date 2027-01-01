import { PAGE_LINKS } from '../../shared/site.ts'
import { html, type Html, type HtmlValue } from './html.ts'

interface Props {
  /** Path of this page, to leave it out of the links. */
  path?: string
  cover: string
  coverAlt: string
  heading: string
  lead: string
  action: { href: string; label: string }
  children?: HtmlValue
}

export const coverUrl = (path: string): string => `/covers${path}.webp`

/** Plain pages: no JavaScript, one picture and text. */
export const renderLayout = ({ path, cover, coverAlt, heading, lead, action, children }: Props): Html => html`
  <header class="cover">
    <img src="${cover}" width="480" height="270" alt="${coverAlt}" fetchpriority="high" />
    <a class="brand" href="/">sudo.fm</a>
    <div class="cover-text">
      <h1>${heading}</h1>
      <p>${lead}</p>
      <a class="solid-btn" href="${action.href}">${action.label}</a>
    </div>
  </header>
  <main>${children}</main>
  <footer>
    <nav aria-label="Canales y canciones">
      <a href="/">Toda la radio</a>
      ${PAGE_LINKS.filter((page) => page.path !== path).map((page) => html`<a href="${page.path}">${page.label}</a>`)}
    </nav>
  </footer>
`
