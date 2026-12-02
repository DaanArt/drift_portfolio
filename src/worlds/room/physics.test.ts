import { describe, expect, test } from 'vitest'
import { computeGeometry, screenBounds } from './geometry.ts'
import { PHYS, stepBodies, type Body } from './physics.ts'

const g = computeGeometry(1440, 900)
const body = (id: string, sx: number, sy: number, extra: Partial<Body> = {}): Body => ({
  id, hero: false, sx, sy, vx: 0, vy: 0, z: -200, r: 50, mass: 4, ext: 60, hh: 40, yaw: 0, yawV: 0, ph: 0, ...extra,
})
const run = (bodies: Body[], steps: number, pointer: { x: number; y: number } | null, obstacles: Body[] = []) => {
  const hits = []
  for (let i = 0; i < steps; i++) hits.push(...stepBodies(bodies, obstacles, 1 / 60, i / 60, pointer, g))
  return hits
}

describe('stepBodies', () => {
  test('bodies flee the pointer', () => {
    const b = body('a', 800, 400)
    run([b], 10, { x: 760, y: 400 })
    expect(b.sx).toBeGreaterThan(800)
  })

  test('null pointer applies no flee force', () => {
    const b = body('a', 800, 400)
    run([b], 10, null)
    expect(Math.abs(b.sx - 800)).toBeLessThan(5)
  })

  test('approaching bodies report a hit with relative speed', () => {
    const a = body('a', 700, 400, { vx: 200 })
    const c = body('c', 802, 400, { vx: -200 })
    const hits = run([a, c], 5, null)
    expect(hits).toHaveLength(1)
    expect(hits[0].vrel).toBeGreaterThan(360)
    expect(hits[0].vrel).toBeLessThan(440)
    expect(a.vx).toBeLessThan(c.vx)
  })

  test('bodies that are moving apart do not report a hit', () => {
    const a = body('a', 700, 400, { vx: -200 })
    const c = body('c', 790, 400, { vx: 200 })
    expect(run([a, c], 1, null)).toHaveLength(0)
  })

  test('obstacles do not move', () => {
    const a = body('a', 700, 400, { vx: 300 })
    const o = body('o', 802, 400, { fixed: true, mass: 1e9 })
    const hits = run([a], 10, null, [o])
    expect(hits.length).toBeGreaterThan(0)
    expect(o.sx).toBe(802)
    expect(o.sy).toBe(400)
    expect(a.vx).toBeLessThan(0)
  })

  test('walls hold', () => {
    const b = body('a', 600, 400, { vx: -PHYS.MAX_SPEED })
    const { minX } = screenBounds(g, b.z, b.ext, b.hh)
    for (let i = 0; i < 120; i++) {
      stepBodies([b], [], 1 / 60, i / 60, null, g)
      expect(b.sx).toBeGreaterThanOrEqual(minX)
    }
  })

  test('large dt is clamped', () => {
    const b = body('a', 800, 400, { vx: PHYS.MAX_SPEED })
    stepBodies([b], [], 5, 0, null, g)
    expect(b.sx - 800).toBeLessThanOrEqual(PHYS.MAX_SPEED * PHYS.MAX_DT + 1)
    const bb = screenBounds(g, b.z, b.ext, b.hh)
    expect(b.sx).toBeLessThanOrEqual(bb.maxX)
  })
})
