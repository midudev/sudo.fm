import { describe, expect, test } from 'bun:test'
import { stat } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { AMBIENCE_BY_KEY, AMBIENCE_CHANNELS, AMBIENCE_CREDITS, AMBIENCE_KEYS } from './ambience.ts'
import { LANGS, localize } from './i18n.ts'

describe('ambience catalog', () => {
  test('maps every channel key cleanly with valid gain and default levels', () => {
    expect(AMBIENCE_KEYS.length).toBe(AMBIENCE_CHANNELS.length)
    for (const ch of AMBIENCE_CHANNELS) {
      expect(AMBIENCE_BY_KEY[ch.key]).toBe(ch)
      expect(ch.defaultLevel).toBeGreaterThan(0)
      expect(ch.defaultLevel).toBeLessThanOrEqual(1)
      expect(ch.gainScale).toBeGreaterThan(0)
      expect(ch.gainScale).toBeLessThanOrEqual(1)
    }
  })

  test('every real audio channel has a non-empty asset file and full attribution credit', async () => {
    const here = path.dirname(fileURLToPath(import.meta.url))
    const publicDir = path.resolve(here, '..', '..', 'public')
    const sampleChannels = AMBIENCE_CHANNELS.filter((c) => c.audioSrc !== null)
    expect(sampleChannels.length).toBeGreaterThanOrEqual(5)
    expect(AMBIENCE_CREDITS.length).toBe(sampleChannels.length)

    for (const ch of sampleChannels) {
      expect(ch.credit).not.toBeNull()
      expect(ch.credit!.author.length).toBeGreaterThan(0)
      for (const lang of LANGS) expect(localize(ch.credit!.license, lang).length).toBeGreaterThan(0)
      expect(ch.credit!.licenseUrl).toMatch(/^https:\/\//)
      expect(ch.credit!.sourceUrl).toMatch(/^https:\/\//)

      const filePath = path.join(publicDir, ch.audioSrc!.replace(/^\/+/, ''))
      const info = await stat(filePath)
      expect(info.size).toBeGreaterThan(10_000)
    }
  })
})
