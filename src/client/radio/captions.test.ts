import { describe, expect, test } from 'bun:test'
import { LANGS } from '../../shared/i18n.ts'
import { formatOnlineCount } from '../../shared/presence.ts'
import { COUNTER_FONT, createCaption, LOGO_FONT, paintCaption } from './captions.ts'
import { createPixels, hex } from './scenes/pixels.ts'

describe('captions', () => {
  test('every letter of a font is a full rectangle, as tall as the others', () => {
    for (const [font, height] of [[LOGO_FONT, 6], [COUNTER_FONT, 5]] as const) {
      for (const [char, rows] of Object.entries(font)) {
        expect([char, rows.length, new Set(rows.map((row) => row.length)).size]).toEqual([char, height, 1])
      }
    }
  })

  test('the fonts have everything the captions say', () => {
    const counts = LANGS.flatMap((lang) => [1_234_567, 89_012].map((count) => formatOnlineCount(count, lang)))
    expect([...'sudo.fm'].filter((char) => !LOGO_FONT[char])).toEqual([])
    expect([...`• ${counts.join('')}`].filter((char) => !COUNTER_FONT[char])).toEqual([])
  })

  test('the outline surrounds the ink without touching it, and the lamp goes its own way', () => {
    const picture = createPixels(12, 10)
    picture.data.fill(hex('#ffffff'))
    paintCaption(picture, createCaption('•l', COUNTER_FONT), 2, 2, 1, 0)
    const red = (x: number, y: number) => picture.data[y * 12 + x]! & 0xff
    expect(red(5, 2)).toBe(0xf6)
    expect(red(6, 2)).toBeLessThan(0x80)
    expect(red(2, 4)).toBe(0xff)
    expect(red(9, 2)).toBe(0xff)
  })
})
