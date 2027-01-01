import { pickLang } from '../shared/i18n.ts'
import { HOME_PATHS } from '../shared/site.ts'

/**
 * `/` in the language of the visitor, without a redirect. The build leaves the
 * radio written in every language, one file each.
 */
export const serveHome = async (request: Request, assets: Pick<Fetcher, 'fetch'>): Promise<Response> => {
  const lang = pickLang({ cookie: request.headers.get('cookie'), acceptLanguage: request.headers.get('accept-language') })
  const response = await assets.fetch(new Request(new URL(HOME_PATHS[lang], request.url), request))
  const localized = new Response(response.body, response)
  localized.headers.append('Vary', 'Accept-Language, Cookie')
  return localized
}
