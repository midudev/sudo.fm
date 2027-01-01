import { describe, expect, test } from 'bun:test'
import { LANGS } from '../../shared/i18n.ts'
import { formatOnlineCount } from '../../shared/presence.ts'
import { CAPTION_HEIGHT, createCaption, GLYPHS, paintCaption } from './captions.ts'
import { createPixels, hex } from './scenes/pixels.ts'

describe('captions', () => {
  test('every glyph is a full rectangle', () => {
    for (const [char, rows] of Object.entries(GLYPHS)) {
      expect([char, rows.length, new Set(rows.map((row) => row.length)).size]).toEqual([char, CAPTION_HEIGHT, 1])
    }
  })

  test('there is a glyph for everything they say', () => {
    const texts = ['sudo.fm', '•', ...LANGS.flatMap((lang) => [1_234_567, 89_012].map((count) => formatOnlineCount(count, lang)))]
    expect([...new Set(texts.join(''))].filter((char) => !GLYPHS[char])).toEqual([])
  })

  test('the outline surrounds the ink without touching it, and the lamp goes its own way', () => {
    const picture = createPixels(12, 10)
    picture.data.fill(hex('#ffffff'))
    paintCaption(picture, createCaption('•l'), 2, 2, 1, 0)
    const red = (x: number, y: number) => picture.data[y * 12 + x]! & 0xff
    expect(red(5, 2)).toBe(0xf6)
    expect(red(6, 2)).toBeLessThan(0x80)
    expect(red(2, 5)).toBe(0xff)
    expect(red(9, 2)).toBe(0xff)
  })
})
