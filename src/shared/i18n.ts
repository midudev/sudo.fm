/** The languages of the site and how each visitor gets theirs. */
export const LANGS = ['en', 'es'] as const
export type Lang = (typeof LANGS)[number]

/** For browsers that ask for none of them. */
export const DEFAULT_LANG: Lang = 'en'

export type Localized = Readonly<Record<Lang, string>>

/** Each language in its own words, for the links that switch to it. */
export const LANG_NAMES: Localized = { en: 'English', es: 'Español' }
export const LOCALES: Localized = { en: 'en-US', es: 'es-ES' }

/** Remembers that somebody chose a language by hand. */
export const LANG_COOKIE = 'lang'

export const isLang = (value: string | null | undefined): value is Lang => LANGS.some((lang) => lang === value)

/** `es-MX` → `es` */
export const parseLang = (tag: string | null | undefined): Lang | null => {
  const lang = tag?.trim().toLowerCase().split('-')[0]
  return isLang(lang) ? lang : null
}

/** For texts that only change with the language sometimes, like the name of a license. */
export const localize = (text: string | Localized, lang: Lang): string => (typeof text === 'string' ? text : text[lang])

const readCookie = (header: string | null | undefined): Lang | null => {
  for (const pair of (header ?? '').split(';')) {
    const [name, value] = pair.split('=')
    if (name?.trim() === LANG_COOKIE) return parseLang(value)
  }
  return null
}

/** The language of ours that the browser prefers: `fr, es;q=0.8, en;q=0.5` → `es`. */
const readAcceptLanguage = (header: string | null | undefined): Lang | null => {
  let best: { lang: Lang; quality: number } | null = null
  for (const entry of (header ?? '').split(',')) {
    const [tag, ...params] = entry.split(';')
    const lang = parseLang(tag)
    if (!lang) continue
    const weight = params.map((param) => /^\s*q=([\d.]+)\s*$/.exec(param)?.[1]).find((q) => q !== undefined)
    const quality = weight === undefined ? 1 : Number(weight)
    if (quality > 0 && quality > (best?.quality ?? 0)) best = { lang, quality }
  }
  return best?.lang ?? null
}

/** What somebody chose by hand, or what their browser asks for. */
export const pickLang = ({ cookie, acceptLanguage }: { cookie?: string | null | undefined; acceptLanguage?: string | null | undefined }): Lang =>
  readCookie(cookie) ?? readAcceptLanguage(acceptLanguage) ?? DEFAULT_LANG
