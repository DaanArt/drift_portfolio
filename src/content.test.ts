import { describe, expect, test } from 'vitest'
import { loadSequence } from './content.ts'

describe('loadSequence', () => {
  const seq = loadSequence()

  test('loads HeadsUp as work 1', () => {
    const w = seq.works[0]
    expect(w.slug).toBe('headsup')
    expect(w.order).toBe(1)
    expect(w.title).toBe('HeadsUp')
    expect(w.year).toBe('2026')
    expect(w.before).toBe('Freshly cast')
    expect(w.after).toBe('Colonised')
    for (const url of [w.introVideo, w.firstFrame, w.beforeImage, w.afterImage]) {
      expect(typeof url).toBe('string')
      expect(url.length).toBeGreaterThan(0)
      expect(url.startsWith('media/')).toBe(false)
    }
  })

  test('process html has four figures and a pair', () => {
    const html = seq.works[0].processHtml
    expect(html.match(/<figure/g)).toHaveLength(6)
    expect(html).toContain('<div class="pair">')
    expect(html).toContain('Figure 4. The first three isolates for HeadsUp.')
    expect(html).not.toContain('src="media/')
  })

  test('loads the room as world 1', () => {
    const r = seq.worlds[0]
    expect(r.key).toBe('room')
    expect(r.order).toBe(1)
    expect(r.hint.startsWith("one of them isn't empty")).toBe(true)
    expect(r.media.room).toBeTruthy()
    expect(r.media.room.startsWith('media/')).toBe(false)
  })

  test('worlds and works line up', () => {
    expect(seq.worlds.length).toBe(seq.works.length)
  })
})
