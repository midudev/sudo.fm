/** On its own so the scene, which shows up first, does not wait for every text of the radio. */
import { DEFAULT_LANG, parseLang, type Lang } from '../../shared/i18n.ts'

/** The language of this page. The HTML already arrives written in it, so it never changes. */
export const lang: Lang = parseLang(document.documentElement.lang) ?? DEFAULT_LANG
