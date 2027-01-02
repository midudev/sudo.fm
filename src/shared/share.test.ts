import { describe, expect, it } from 'bun:test'
import { buildAtmosphereUrl, clearAtmosphereParams, parseAtmosphereParams } from './share.ts'

describe('share atmosphere URL', () => {
  it('round-trips scene, channel, crt, live, room and ambience levels', () => {
    const href = buildAtmosphereUrl({
      vibe: 'ambient',
      scene: 'ramen',
      crt: false,
      live: true,
      room: 'dev42a',
      ambience: { rain: 0.45, vinyl: 0.3, brown: 0.2, cafe: 0 },
    })
    const params = new URL(href, 'https://sudo.fm').searchParams
    const parsed = parseAtmosphereParams(params)
    expect(parsed).toEqual({
      track: undefined,
      vibe: 'ambient',
      scene: 'ramen',
      crt: false,
      live: true,
      room: 'dev42a',
      ambience: { rain: 0.45, vinyl: 0.3, brown: 0.2 },
    })
  })

  it('ignores invalid scene, room, and out-of-range ambience values', () => {
    const params = new URLSearchParams('scene=bogus&room=!!&rain=999&brown=-5&crt=maybe')
    expect(parseAtmosphereParams(params)).toEqual({
      track: undefined,
      vibe: undefined,
      scene: undefined,
      crt: undefined,
      live: undefined,
      room: undefined,
      ambience: {},
    })
  })

  it('clears atmosphere params while preserving unrelated query params and room', () => {
    const params = new URLSearchParams('scene=ramen&rain=40&crt=0&live=1&track=abc&room=dev42a&utm=x')
    clearAtmosphereParams(params)
    expect(params.toString()).toBe('room=dev42a&utm=x')
  })
})
