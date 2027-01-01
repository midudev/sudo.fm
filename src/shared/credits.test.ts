import { describe, expect, it } from 'bun:test'
import { artistCredits } from './credits.ts'

const license = 'CC BY 4.0'

describe('artistCredits', () => {
  it('lists each licensed artist once, the one with more tracks first', () => {
    const credits = artistCredits([
      { artist: 'Kevin MacLeod', license },
      { artist: 'Purrple Cat', license },
      { artist: 'Purrple Cat', license },
    ])
    expect(credits).toEqual([
      { name: 'Purrple Cat', url: 'https://purrplecat.com' },
      { name: 'Kevin MacLeod', url: 'https://incompetech.com' },
    ])
  })

  it('links unknown artists to the source of their track', () => {
    expect(artistCredits([{ artist: 'Someone New', license, sourceUrl: 'https://example.com/album' }])).toEqual([{ name: 'Someone New', url: 'https://example.com/album' }])
    expect(artistCredits([{ artist: 'Someone New', license }])).toEqual([{ name: 'Someone New' }])
  })

  it('skips tracks without artist or license', () => {
    expect(artistCredits([{ artist: 'sudo.fm' }, { license }])).toEqual([])
  })
})
