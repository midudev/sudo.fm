import { describe, expect, test } from 'bun:test'
import { createLight, type Light } from './light.ts'
import { createPixels, hex } from './scenes/pixels.ts'

const W = 160
const H = 90
const WHITE = hex('#ffffff')

const settle = (light: Light) => {
  for (let i = 0; i < 1000 && light.moving; i++) light.move(16, W, H)
  expect(light.moving).toBe(false)
}

/** Brightness of a white picture under the light, from 0 to 255. */
const look = (light: Light) => {
  const picture = createPixels(W, H)
  picture.data.fill(WHITE)
  light.paint(picture)
  return (x: number, y: number) => picture.data[y * W + x]! & 0xff
}

describe('light', () => {
  test('the place sleeps in the dark until somebody comes', () => {
    const light = createLight(true)
    expect(light.moving).toBe(false)
    const at = look(light)
    expect(at(0, 0)).toBe(at(80, 45))
    expect(at(80, 45)).toBeLessThan(120)
  })

  test('the pointer lights up what is around it and nothing else', () => {
    const light = createLight(true)
    light.aim({ x: 0.25, y: 0.5 })
    settle(light)
    const at = look(light)
    expect(at(40, 45)).toBe(255)
    expect(at(150, 45)).toBeLessThan(120)
  })

  test('it lights up where the pointer comes in', () => {
    const light = createLight(true)
    light.aim({ x: 0.9, y: 0.5 })
    light.move(40, W, H)
    const at = look(light)
    expect(at(143, 45)).toBeGreaterThan(at(80, 45))
  })

  test('it goes out when the pointer leaves', () => {
    const light = createLight(true)
    light.aim({ x: 0.5, y: 0.5 })
    settle(light)
    light.aim(null)
    settle(light)
    expect(look(light)(80, 45)).toBeLessThan(120)
  })

  test('with the music it grows from the pointer until everything is lit', () => {
    const light = createLight(true)
    light.aim({ x: 0, y: 0 })
    settle(light)
    light.setWaiting(false)
    light.move(60, W, H)
    const growing = look(light)
    expect(growing(0, 0)).toBe(255)
    expect(growing(W - 1, H - 1)).toBeLessThan(120)
    settle(light)
    const at = look(light)
    expect([at(0, 0), at(W - 1, 0), at(0, H - 1), at(W - 1, H - 1)]).toEqual([255, 255, 255, 255])
  })

  test('without motion it changes in one step', () => {
    const light = createLight(true)
    light.setWaiting(false)
    light.move(Infinity, W, H)
    expect(light.moving).toBe(false)
    expect(look(light)(0, 0)).toBe(255)
    light.setWaiting(true)
    light.move(Infinity, W, H)
    expect(light.moving).toBe(false)
    expect(look(light)(80, 45)).toBeLessThan(120)
  })
})
