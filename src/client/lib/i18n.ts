/** The texts of the radio, loaded only for the language of this page. */
import { LANG_COOKIE, type Lang } from '../../shared/i18n.ts'
import type { Messages } from '../../shared/messages.ts'
import { lang } from './lang.ts'

export { lang }
export const t: Messages =
  lang === 'es'
    ? (await import('../../shared/messages.es.ts')).es
    : (await import('../../shared/messages.en.ts')).en

const ONE_YEAR_S = 31_536_000

/** A cookie because the Worker needs it: it chooses the language of `/` before sending the page (src/worker/home.ts). */
export const rememberLang = (chosen: Lang): void => {
  document.cookie = `${LANG_COOKIE}=${chosen}; path=/; max-age=${ONE_YEAR_S}; samesite=lax`
}
