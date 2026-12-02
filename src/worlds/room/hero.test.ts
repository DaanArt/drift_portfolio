import { describe, expect, test } from 'vitest'
import { advance, centerProgress, mergeProgress, newStory, registerHit, stopStory, STORY } from './hero.ts'
import type { Body, Hit } from './physics.ts'

const b = (hero: boolean) => ({ hero }) as Body
const hit = (vrel: number, hero = true): Hit => ({ a: b(false), b: b(hero), vrel, x: 0, y: 0 })

function runFor(s: ReturnType<typeof newStory>, seconds: number, clear = true) {
  const events: string[] = []
  for (let t = 0; t < seconds; t += 1 / 60) { const e = advance(s, 1 / 60, clear); if (e) events.push(e) }
  return events
}

describe('registerHit', () => {
  test('only hits on the HeadsUp block count', () => {
    const s = newStory()
    expect(registerHit(s, hit(500, false), 1)).toBeNull()
    expect(s.level).toBe(0)
  })

  test('soft hits do not crack', () => {
    const s = newStory()
    expect(registerHit(s, hit(STORY.CRACK_SPEED - 1), 1)).toBeNull()
    expect(registerHit(s, hit(STORY.CRACK_SPEED + 1), 2)).toBe('crack1')
    expect(s.level).toBe(1)
  })

  test('cooldown', () => {
    const s = newStory()
    expect(registerHit(s, hit(300), 1.0)).toBe('crack1')
    expect(registerHit(s, hit(300), 1.3)).toBeNull()
    expect(registerHit(s, hit(300), 1.61)).toBe('crack2')
  })

  test('third crack splits', () => {
    const s = newStory()
    registerHit(s, hit(300), 1); registerHit(s, hit(300), 2)
    expect(registerHit(s, hit(300), 3)).toBe('split')
    expect(s.phase).toBe('split')
    expect(s.level).toBe(3)
    expect(registerHit(s, hit(300), 4)).toBeNull()
  })
})

describe('advance', () => {
  const split = () => { const s = newStory(); registerHit(s, hit(300), 1); registerHit(s, hit(300), 2); registerHit(s, hit(300), 3); return s }

  test('nothing happens before the split', () => {
    const s = newStory()
    expect(runFor(s, 5)).toEqual([])
    expect(s.phase).toBe('whole')
  })

  test('head waits until free', () => {
    const s = split()
    expect(runFor(s, 10, false)).toEqual([])
    expect(advance(s, 1 / 60, true)).toBe('startCenter')
    expect(s.phase).toBe('toCenter')
  })

  test('centre then merge then one handoff', () => {
    const s = split()
    advance(s, 1 / 60, true)
    expect(runFor(s, STORY.TO_CENTER_S - 0.1)).toEqual([])
    expect(centerProgress(s)).toBeGreaterThan(0.9)
    expect(runFor(s, 0.2)).toEqual(['startMerge'])
    expect(s.phase).toBe('merge')
    expect(runFor(s, STORY.MERGE_S - 0.1)).toEqual([])
    expect(mergeProgress(s)).toBeGreaterThan(0.95)
    expect(runFor(s, 0.1 + STORY.HANDOFF_DELAY_S + 0.1)).toEqual(['handoff'])
    expect(s.phase).toBe('done')
    expect(mergeProgress(s)).toBe(1)
    expect(runFor(s, 5)).toEqual([])
  })

  test('advance after stop', () => {
    const s = split()
    advance(s, 1 / 60, true)
    runFor(s, STORY.TO_CENTER_S + 1)
    expect(s.phase).toBe('merge')
    stopStory(s)
    expect(runFor(s, 20)).toEqual([])
    expect(registerHit(s, hit(300), 100)).toBeNull()
  })
})
