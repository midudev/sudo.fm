import { describe, expect, it } from 'bun:test'
import { LANGS, parseLang, pickLang } from './i18n.ts'
import { MESSAGES } from './messages.ts'
import { SCENES } from './scenes.ts'

describe('pickLang', () => {
  it('follows the order of the browser', () => {
    expect(pickLang({ acceptLanguage: 'es-ES,es;q=0.9,en;q=0.8' })).toBe('es')
    expect(pickLang({ acceptLanguage: 'es-MX' })).toBe('es')
    expect(pickLang({ acceptLanguage: 'en-GB,en;q=0.9,es;q=0.8' })).toBe('en')
    expect(pickLang({ acceptLanguage: 'en;q=0.4, es;q=0.7' })).toBe('es')
  })

  it('skips the languages it does not speak', () => {
    expect(pickLang({ acceptLanguage: 'ca-ES,ca;q=0.9,es;q=0.8,en;q=0.7' })).toBe('es')
    expect(pickLang({ acceptLanguage: 'fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7' })).toBe('en')
    expect(pickLang({ acceptLanguage: 'es;q=0, en;q=0.1' })).toBe('en')
  })

  it('speaks English to everybody else, search engines included', () => {
    for (const acceptLanguage of [undefined, null, '', '*', 'fr', 'de-DE,de;q=0.9', ';,;q=1,']) expect(pickLang({ acceptLanguage })).toBe('en')
  })

  it('prefers what somebody chose by hand', () => {
    expect(pickLang({ cookie: 'theme=dark; lang=en', acceptLanguage: 'es' })).toBe('en')
    expect(pickLang({ cookie: 'lang=es', acceptLanguage: 'en' })).toBe('es')
    expect(pickLang({ cookie: 'lang=fr; slang=en', acceptLanguage: 'es' })).toBe('es')
  })
})

it('reads the language out of a tag', () => {
  expect(parseLang(' ES-419 ')).toBe('es')
  expect(parseLang('est')).toBeNull()
  expect(parseLang(undefined)).toBeNull()
})

describe('texts', () => {
  const plain = (lang: (typeof LANGS)[number]) => Object.entries(MESSAGES[lang]).filter((entry): entry is [string, string] => typeof entry[1] === 'string')

  it('are never empty, and keep the spaces that join them to what comes next', () => {
    const english = new Map(plain('en'))
    for (const lang of LANGS) {
      for (const [key, text] of plain(lang)) {
        expect(text.trim().length, `${lang}.${key}`).toBeGreaterThan(0)
        expect([text.startsWith(' '), text.endsWith(' ')], `${lang}.${key}`).toEqual([english.get(key)!.startsWith(' '), english.get(key)!.endsWith(' ')])
      }
    }
  })

  it('handle one and many', () => {
    expect(MESSAGES.en.minutes(1)).toBe('1 minute')
    expect(MESSAGES.en.seconds(0)).toBe('0 seconds')
    expect(MESSAGES.es.minutes(2)).toBe('2 minutos')
    expect(MESSAGES.en.nowPlaying('Who’s There?', 'Purrple Cat')).toBe('Now playing: Who’s There? by Purrple Cat')
  })

  it('name every scene differently', () => {
    for (const lang of LANGS) expect(new Set(SCENES.map(({ label }) => label[lang])).size, lang).toBe(SCENES.length)
  })
})
