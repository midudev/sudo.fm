import { describe, expect, it } from 'bun:test'
import { filterTracksByVibe, isVibeId, parseVibeId, trackMatchesVibe } from './vibes.ts'

const sample = [
  { id: 'rainy-track', genres: ['lofi', 'piano'], moods: ['rainy', 'nostalgic'] },
  { id: 'night-track', genres: ['lofi', 'jazz-hop', 'rhodes'], moods: ['late-night'] },
  { id: 'study-track', genres: ['lofi', 'chillhop'], moods: ['focus', 'calm'] },
  { id: 'beat-track', genres: ['lofi', 'boom-bap'], moods: ['groove'] },
]

describe('vibes', () => {
  it('validates and parses vibe ids safely', () => {
    expect(isVibeId('rain')).toBe(true)
    expect(isVibeId('unknown')).toBe(false)
    expect(parseVibeId('night')).toBe('night')
    expect(parseVibeId('invalid')).toBe('all')
    expect(parseVibeId(null)).toBe('all')
  })

  it('matches tracks by genre or mood', () => {
    expect(trackMatchesVibe(sample[0]!, 'rain')).toBe(true)
    expect(trackMatchesVibe(sample[0]!, 'night')).toBe(false)
    expect(trackMatchesVibe(sample[1]!, 'night')).toBe(true)
    expect(trackMatchesVibe(sample[2]!, 'study')).toBe(true)
    expect(trackMatchesVibe(sample[3]!, 'beats')).toBe(true)
    expect(trackMatchesVibe(sample[3]!, 'all')).toBe(true)
  })

  it('filters tracks and falls back to all tracks if none match', () => {
    expect(filterTracksByVibe(sample, 'rain').map((t) => t.id)).toEqual(['rainy-track'])
    expect(filterTracksByVibe(sample, 'all')).toHaveLength(4)
    expect(filterTracksByVibe([sample[0]!], 'beats').map((t) => t.id)).toEqual(['rainy-track'])
  })
})
