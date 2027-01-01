import { describe, expect, test } from 'bun:test'
import { volumeToGain } from './volume.ts'

const decibels = (gain: number) => 20 * Math.log10(gain)

describe('volumeToGain', () => {
  test('keeps both ends: silence and full volume', () => {
    expect(volumeToGain(0)).toBe(0)
    expect(volumeToGain(1)).toBe(1)
  })

  test('never leaves the range an <audio> element accepts', () => {
    expect(volumeToGain(-0.5)).toBe(0)
    expect(volumeToGain(1.5)).toBe(1)
  })

  test('the lowest step is very quiet, but not silent', () => {
    expect(volumeToGain(0.05)).toBeGreaterThan(0)
    expect(decibels(volumeToGain(0.05))).toBeCloseTo(-65, 0)
  })

  test('every step up is louder', () => {
    const gains = Array.from({ length: 21 }, (_, step) => volumeToGain(step / 20))
    for (let i = 1; i < gains.length; i++) expect(gains[i]!).toBeGreaterThan(gains[i - 1]!)
  })
})
