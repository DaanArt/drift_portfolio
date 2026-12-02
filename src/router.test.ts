import { describe, expect, test } from 'vitest'
import type { Sequence, WorkContent, WorldContent } from './content.ts'
import { nextWorldHash, parseRoute, routeToHash } from './router.ts'

const work = (slug: string, order: number) => ({ slug, order }) as WorkContent
const world = (key: string, order: number) => ({ key, order }) as WorldContent
const one: Sequence = { works: [work('headsup', 1)], worlds: [world('room', 1)] }
const two: Sequence = { works: [work('headsup', 1), work('second', 2)], worlds: [world('room', 1), world('other', 2)] }

describe('parseRoute', () => {
  test('the site root is world 1', () => {
    for (const h of ['', '#', '#/']) expect(parseRoute(h, one)).toEqual({ kind: 'world', index: 0 })
  })
  test('numbered worlds', () => {
    expect(parseRoute('#/world/1', one)).toEqual({ kind: 'world', index: 0 })
    expect(parseRoute('#/world/2', two)).toEqual({ kind: 'world', index: 1 })
    expect(parseRoute('#/world/9', two)).toEqual({ kind: 'world', index: 0 })
  })
  test('works and their process view', () => {
    expect(parseRoute('#/headsup', one)).toEqual({ kind: 'work', slug: 'headsup', process: false })
    expect(parseRoute('#/headsup/process', one)).toEqual({ kind: 'work', slug: 'headsup', process: true })
  })
  test('unknown addresses fall back to world 1', () => {
    expect(parseRoute('#/nope', one)).toEqual({ kind: 'world', index: 0 })
    expect(parseRoute('#/headsup/nope', one)).toEqual({ kind: 'world', index: 0 })
  })
})

describe('routeToHash', () => {
  test('round-trips', () => {
    expect(routeToHash({ kind: 'world', index: 0 })).toBe('#/')
    expect(routeToHash({ kind: 'world', index: 1 })).toBe('#/world/2')
    expect(routeToHash({ kind: 'work', slug: 'headsup', process: false })).toBe('#/headsup')
    expect(routeToHash({ kind: 'work', slug: 'headsup', process: true })).toBe('#/headsup/process')
    for (const h of ['#/', '#/world/2', '#/headsup', '#/headsup/process', '#/second']) expect(routeToHash(parseRoute(h, two))).toBe(h)
  })
})

describe('nextWorldHash', () => {
  test('no next world yet', () => expect(nextWorldHash('headsup', one)).toBeNull())
  test('next world exists', () => expect(nextWorldHash('headsup', two)).toBe('#/world/2'))
  test('after the last work, back to world 1', () => expect(nextWorldHash('second', two)).toBe('#/'))
})
