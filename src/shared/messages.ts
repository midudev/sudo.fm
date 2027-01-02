/**
 * Every text of the radio. Each language lives in its own file so the client
 * only loads the language of the active page, while build/SSR/tests import both here.
 */
import type { Lang } from './i18n.ts'
import { en, type Messages } from './messages.en.ts'
import { es } from './messages.es.ts'

export type { Messages }
export const MESSAGES: Readonly<Record<Lang, Messages>> = { en, es }
