import { describe, expect, test } from 'bun:test'
import type { PublicTrack } from '../../shared/types.ts'
import { escapeHtml, html, raw } from './html.ts'
import { renderHomeShell, renderPages } from './render.ts'

const sampleTracks: PublicTrack[] = [
  {
    id: 'midnight-rain',
    title: 'Midnight & <Rain>',
    artist: 'Test "Artist"',
    duration: 185,
    src: '/audio/midnight-rain.m4a',
    genres: ['lofi', 'chillhop'],
    moods: ['rain', 'study'],
    bpm: 78,
    license: 'CC BY 4.0',
    licenseUrl: 'https://creativecommons.org/licenses/by/4.0/',
    createdAt: '2026-01-01T00:00:00Z',
  },
]

describe('html template helper', () => {
  test('escapes unsafe characters in interpolated strings', () => {
    expect(escapeHtml(`<script>"a" & 'b'</script>`)).toBe('&lt;script&gt;&quot;a&quot; &amp; &#39;b&#39;&lt;/script&gt;')
    const rendered = html`<p>${'<img onerror=alert(1)>'}</p>`
    expect(rendered.value).toBe('<p>&lt;img onerror=alert(1)&gt;</p>')
  })

  test('joins nested Html arrays and ignores falsy values', () => {
    const items = ['one', 'two']
    const rendered = html`<ul>${items.map((item) => html`<li>${item}</li>`)}${false}${null}${undefined}</ul>`
    expect(rendered.value).toBe('<ul><li>one</li><li>two</li></ul>')
    expect(html`${raw('<b>ok</b>')}`.value).toBe('<b>ok</b>')
  })
})

describe('static page renderer', () => {
  test('renders HomeShell with expected structure and track count', () => {
    const shell = renderHomeShell(42)
    expect(shell).toContain('<div class="viewport" data-crt data-waiting>')
    expect(shell).toContain('class="start"')
    expect(shell).toContain('42 canciones instrumentales')
    expect(shell).toContain('<svg viewBox="0 0 13 13"')
    expect(shell).toContain('href="/canciones"')
  })

  test('renders all static pages and escapes track metadata', () => {
    const pages = renderPages(sampleTracks)
    const paths = pages.map((p) => p.path)
    expect(paths).toContain('/lofi-para-estudiar')
    expect(paths).toContain('/canciones')
    expect(paths).toContain('/404')

    const catalog = pages.find((p) => p.path === '/canciones')!
    expect(catalog.body).toContain('Midnight &amp; &lt;Rain&gt;')
    expect(catalog.body).toContain('Test &quot;Artist&quot;')
    expect(catalog.body).not.toContain('<Rain>')
    expect(catalog.body).not.toContain('<link rel="preload"')
  })
})
