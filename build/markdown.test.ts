import { describe, expect, test } from 'vitest'
import { markdownToModule, renderMarkdown } from './markdown.ts'

describe('renderMarkdown', () => {
  test('front matter becomes attributes', () => {
    const r = renderMarkdown('---\ntitle: HeadsUp\nyear: 2026\n---\nHi')
    expect(r.attributes).toEqual({ title: 'HeadsUp', year: 2026 })
    expect(r.html).toBe('<p>Hi</p>\n')
  })

  test('single image becomes a figure with caption and size', () => {
    const r = renderMarkdown('![Plates](media/plates.webp "Figure 1. Plates."){.wide}')
    expect(r.html).toContain('<figure class="wide">')
    expect(r.html).toContain('alt="Plates"')
    expect(r.html).toContain('<figcaption>Figure 1. Plates.</figcaption>')
    expect(r.html).not.toContain('<p>')
    expect(r.assets).toEqual(['media/plates.webp'])
  })

  test('image without a title has no caption', () => {
    const r = renderMarkdown('![Plates](media/plates.webp)')
    expect(r.html).toContain('<figure>')
    expect(r.html).not.toContain('figcaption')
  })

  test('two images become a pair', () => {
    const r = renderMarkdown('![A](media/a.webp "One") ![B](media/b.webp "Two")')
    expect(r.html).toContain('<div class="pair">')
    expect(r.html.match(/<figure/g)).toHaveLength(2)
    expect(r.html).toContain('<figcaption>One</figcaption>')
    expect(r.html).toContain('<figcaption>Two</figcaption>')
  })

  test('front matter media becomes an asset', () => {
    const r = renderMarkdown('---\nvideo: media/t.mp4\ntitle: X\n---\n')
    expect(r.assets).toContain('media/t.mp4')
    expect(r.attributes.title).toBe('X')
  })

  test('non-breaking spaces and curly quotes survive', () => {
    const r = renderMarkdown('500&nbsp;ml, roommates’ rooms')
    // markdown-it decodes the entity into the U+00A0 character itself, which renders identically
    expect(r.html).toContain('500\u00a0ml, roommates’ rooms')
  })
})

describe('markdownToModule', () => {
  test('module imports every asset', () => {
    const code = markdownToModule('---\nvideo: media/t.mp4\n---\n![Plates](media/plates.webp "Cap"){.wide}')
    expect(code).toMatch(/import \w+ from "\.\/media\/plates\.webp"/)
    expect(code).toMatch(/import \w+ from "\.\/media\/t\.mp4"/)
    expect(code).toContain('export const html')
    expect(code).toContain('export const attributes')
    expect(code).not.toContain('"media/plates.webp"')
  })

  test('module evaluates to html and attributes with asset urls', async () => {
    const code = markdownToModule('---\nvideo: media/t.mp4\n---\n![P](media/p.webp)')
      .replace(/import (\w+) from "\.\/media\/([^"]+)";/g, 'const $1 = "/assets/$2";')
      .replace(/export const /g, 'exports.')
    const exports: { html?: string; attributes?: Record<string, unknown> } = {}
    new Function('exports', code)(exports)
    expect(exports.attributes).toEqual({ video: '/assets/t.mp4' })
    expect(exports.html).toContain('src="/assets/p.webp"')
  })
})
