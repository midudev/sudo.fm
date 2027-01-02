/**
 * What search engines and link previews read, and the text of every page. The
 * text itself is in `pages.en.ts` and `pages.es.ts`.
 * Pictures: `public/og/<id>-<lang>.png` for previews and `public/covers/<id>.webp`.
 * Never import it from the client bundle.
 */
import { DEFAULT_LANG, LANGS, type Lang } from './i18n.ts'
import { PAGES_EN } from './pages.en.ts'
import { PAGES_ES } from './pages.es.ts'
import { HOME_PATHS, PAGE_LINKS, pagePath, type PageId } from './site.ts'
import type { PublicTrack } from './types.ts'

export type ChannelId = Exclude<PageId, 'songs'>

interface MetaText {
  title: string
  description: string
  imageAlt: string
}

/** Drawings of `src/client/pages/pixelArt.ts`. */
export type FeatureIcon = 'keys' | 'timer' | 'cup' | 'pads' | 'keyboard' | 'tab' | 'storm' | 'microphone' | 'moon' | 'vinyl'

interface ChannelText extends MetaText {
  heading: string
  lead: string
  /** A drawing, short title and brief detail for readers and search engines. */
  features: readonly { icon: FeatureIcon; title: string; detail: string }[]
}

/** Everything to translate for the pages that are only HTML. */
export interface PageTexts {
  home: MetaText
  channels: Record<ChannelId, ChannelText>
  songs: MetaText & { heading: string }
  labels: {
    wholeRadio: string
    listenToRadio: string
    listenToChannel: string
    songsLead: (count: number) => string
    /** Goes before the names of the licenses. */
    songsLicensed: (count: number) => string
    /** Goes before the website of an artist. */
    moreMusicAt: string
    ownSongs: string
    editsNote: string
    someSongs: string
    /** Goes before the link to all the songs, `fullList`. */
    channelSongs: (count: number) => string
    fullList: string
  }
}

export interface PageMeta extends MetaText {
  id: 'home' | PageId
  lang: Lang
  /** Canonical path of the page, without trailing slash except for the home. */
  path: string
  /** File in `public/og/`, 1200×630. */
  image: string
}

export type ChannelPage = PageMeta & ChannelText & { id: ChannelId }
export type SongsPage = PageMeta & PageTexts['songs'] & { id: 'songs' }

/** A page that is only HTML. */
export interface StaticPage {
  /** Path without extension: `/lofi-de-noche`, `/404`. */
  path: string
  lang: Lang
  head: string
  /** The biggest thing on the first screen, to ask for it before anything else. */
  cover: string
  body: string
}

/** What the build needs from `src/client/pages/render.ts`. */
export interface PageRenderer {
  renderHomeShell: (trackCount: number, lang: Lang) => string
  renderPages: (tracks: readonly PublicTrack[]) => StaticPage[]
}

type ByLang<T> = Readonly<Record<Lang, T>>

const TEXTS: ByLang<PageTexts> = { en: PAGES_EN, es: PAGES_ES }

const byLang = <T>(make: (lang: Lang) => T): ByLang<T> => Object.fromEntries(LANGS.map((lang) => [lang, make(lang)])) as Record<Lang, T>

/** Search engines ask for no language, so `/` is the home in the default one. */
export const canonicalPath = (id: PageMeta['id'], lang: Lang): string => {
  if (id !== 'home') return pagePath(id, lang)
  return lang === DEFAULT_LANG ? '/' : HOME_PATHS[lang]
}

const describe = <Id extends PageMeta['id'], Text extends MetaText>(id: Id, lang: Lang, text: Text) => ({
  ...text,
  id,
  lang,
  path: canonicalPath(id, lang),
  image: `/og/${id}-${lang}.png`,
})

export const HOMES: ByLang<PageMeta> = byLang((lang) => describe('home', lang, TEXTS[lang].home))

export const CHANNEL_PAGES: ByLang<readonly ChannelPage[]> = byLang((lang) =>
  PAGE_LINKS[lang].flatMap(({ id }) => (id === 'songs' ? [] : [describe(id, lang, TEXTS[lang].channels[id])])),
)

export const SONGS_PAGES: ByLang<SongsPage> = byLang((lang) => describe('songs', lang, TEXTS[lang].songs))

export const PAGE_LABELS: ByLang<PageTexts['labels']> = byLang((lang) => TEXTS[lang].labels)

/** Pages that search engines should index, in the order they are linked. */
export const INDEXED_PAGES: ByLang<readonly PageMeta[]> = byLang((lang) => [HOMES[lang], ...CHANNEL_PAGES[lang], SONGS_PAGES[lang]])

/** There is a single 404 page for the whole site, so it speaks both languages. */
export const NOT_FOUND = {
  title: 'Page not found · Página no encontrada | sudo.fm',
  coverAlt: 'The Earth seen from the surface of the Moon, in pixel art',
  heading: 'Nothing is playing here',
  lead: 'This page does not exist or has moved. The radio is still on air.',
  leadEs: 'Esta página no existe o ha cambiado de sitio. La radio sigue en antena.',
  action: 'Go to the radio',
}
