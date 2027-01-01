/**
 * Tiny auto-escaping HTML template helper for build-time static pages.
 * Every interpolated value is escaped unless wrapped with `html` or `raw()`.
 */

const HTML_BRAND = Symbol('html')

export interface Html {
  readonly [HTML_BRAND]: true
  readonly value: string
}

export type HtmlValue = Html | string | number | false | null | undefined | readonly HtmlValue[]

const ESCAPE: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
}

export const escapeHtml = (text: string): string => text.replace(/[&<>"']/g, (ch) => ESCAPE[ch]!)

export const raw = (value: string): Html => ({ [HTML_BRAND]: true, value })

const isHtml = (value: unknown): value is Html =>
  typeof value === 'object' && value !== null && HTML_BRAND in value

const serialize = (value: HtmlValue): string => {
  if (value === null || value === undefined || value === false) return ''
  if (Array.isArray(value)) return value.map(serialize).join('')
  if (isHtml(value)) return value.value
  return escapeHtml(String(value))
}

export const html = (strings: TemplateStringsArray, ...values: HtmlValue[]): Html => {
  let out = strings[0] ?? ''
  for (let i = 0; i < values.length; i++) {
    out += serialize(values[i]) + (strings[i + 1] ?? '')
  }
  return raw(out)
}
