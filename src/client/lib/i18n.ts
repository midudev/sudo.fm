/** The texts of the radio, in the language of this page. */
import { LANG_COOKIE, type Lang } from '../../shared/i18n.ts'
import { MESSAGES } from '../../shared/messages.ts'
import { lang } from './lang.ts'

export { lang }
export const t = MESSAGES[lang]

const ONE_YEAR_S = 31_536_000

/** A cookie because the Worker needs it: it chooses the language of `/` before sending the page (src/worker/home.ts). */
export const rememberLang = (chosen: Lang): void => {
  document.cookie = `${LANG_COOKIE}=${chosen}; path=/; max-age=${ONE_YEAR_S}; samesite=lax`
}
