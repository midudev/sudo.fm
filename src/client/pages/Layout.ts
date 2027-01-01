import { LANG_NAMES, LANGS, type Lang } from '../../shared/i18n.ts'
import { MESSAGES } from '../../shared/messages.ts'
import { PAGE_LABELS } from '../../shared/pages.ts'
import { HOME_PATHS, PAGE_LINKS, pagePath, type PageId } from '../../shared/site.ts'
import { html, type Html, type HtmlValue } from './html.ts'

interface Props {
  /** To leave this page out of the links, and to find it in the other languages. */
  id: PageId | '404'
  lang: Lang
  coverAlt: string
  heading: string
  lead: HtmlValue
  action: { href: string; label: string }
  children?: HtmlValue
}

export const coverUrl = (id: Props['id']): string => `/covers/${id}.webp`

/** Plain pages: no JavaScript, one picture and text. */
export const renderLayout = ({ id, lang, coverAlt, heading, lead, action, children }: Props): Html => html`
  <header class="cover">
    <img src="${coverUrl(id)}" width="480" height="270" alt="${coverAlt}" fetchpriority="high" />
    <a class="brand" href="${HOME_PATHS[lang]}">sudo.fm</a>
    <div class="cover-text">
      <h1>${heading}</h1>
      <p>${lead}</p>
      <a class="solid-btn" href="${action.href}">${action.label}</a>
    </div>
  </header>
  <main>${children}</main>
  <footer>
    <nav aria-label="${MESSAGES[lang].channelsAndSongs}">
      <a href="${HOME_PATHS[lang]}">${PAGE_LABELS[lang].wholeRadio}</a>
      ${PAGE_LINKS[lang].filter((page) => page.id !== id).map((page) => html`<a href="${page.path}">${page.label}</a>`)}
      ${LANGS.filter((other) => other !== lang).map(
        (other) =>
          html`<a href="${id === '404' ? HOME_PATHS[other] : pagePath(id, other)}" hreflang="${other}" lang="${other}">${LANG_NAMES[other]}</a>`,
      )}
    </nav>
  </footer>
`
