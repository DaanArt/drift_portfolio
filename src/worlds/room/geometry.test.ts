import { describe, expect, test } from 'vitest'
import { clampToBounds, computeGeometry, floorAt, kOf, PHOTO, screenBounds, toScreen, toWorld, type Geometry } from './geometry.ts'

const SIZES: [number, number][] = [[1440, 900], [1100, 900], [390, 844], [844, 390]]
const toPhoto = (g: Geometry, x: number, y: number) => [(x - g.img.left) / g.s, (y - g.img.top) / g.s]

describe('computeGeometry', () => {
  test('vanishing point is the perspective origin', () => {
    const g = computeGeometry(1440, 900)
    expect(g.img.left + PHOTO.vpx * g.s).toBeCloseTo(g.Ox, 2)
    expect(g.img.top + PHOTO.vpy * g.s).toBeCloseTo(g.Oy, 2)
    expect(g.P).toBeCloseTo(1786 * g.s, 6)
    expect(g.F).toBeCloseTo(309 * g.s, 6)
  })

  test('photo covers the viewport', () => {
    for (const [w, h] of SIZES) {
      const g = computeGeometry(w, h)
      expect(g.img.left).toBeLessThanOrEqual(0)
      expect(g.img.top).toBeLessThanOrEqual(0)
      expect(g.img.left + g.img.width).toBeGreaterThanOrEqual(w - 1e-6)
      expect(g.img.top + g.img.height).toBeGreaterThanOrEqual(h - 1e-6)
    }
  })

  test("3D floor edges land on the photo's floor lines", () => {
    for (const [w, h] of [[1440, 900], [390, 844]] as const) {
      const g = computeGeometry(w, h)
      for (const z of [0, -500, -2000]) {
        const [lx, ly] = toPhoto(g, ...toScreen(g, g.Xl, g.Yf, z))
        expect(Math.abs(ly - (PHOTO.left.m * lx + PHOTO.left.b))).toBeLessThan(1)
        const [rx, ry] = toPhoto(g, ...toScreen(g, g.Xr, g.Yf, z))
        expect(Math.abs(ry - (PHOTO.right.m * rx + PHOTO.right.b))).toBeLessThan(1)
      }
    }
  })

  test('floorAt is the floor plane on screen', () => {
    const g = computeGeometry(1440, 900)
    for (const z of [0, -300, -1000]) expect(floorAt(g, z)).toBeCloseTo(toScreen(g, g.Ox, g.Yf, z)[1], 6)
  })

  test('portrait keeps the vanishing point near the middle', () => {
    const g = computeGeometry(390, 844)
    expect(g.Ox).toBeGreaterThanOrEqual(0.35 * 390)
    expect(g.Ox).toBeLessThanOrEqual(0.65 * 390)
  })

  test('landscape keeps the photo centred', () => {
    const g = computeGeometry(1440, 900)
    expect(g.img.left).toBeCloseTo((1440 - g.img.width) / 2, 6)
  })

  test('size scale', () => {
    const d = computeGeometry(1440, 900)
    expect(d.sizeScale).toBeCloseTo(d.U, 9)
    expect(computeGeometry(390, 844).sizeScale).toBeCloseTo(390 / 800, 9)
  })
})

describe('projection', () => {
  test('toWorld and toScreen are inverse', () => {
    const g = computeGeometry(1440, 900)
    for (let i = 0; i < 20; i++) {
      const sx = Math.random() * 1440, sy = Math.random() * 900, z = -Math.random() * 800
      const [wx, wy] = toWorld(g, sx, sy, z)
      const [bx, by] = toScreen(g, wx, wy, z)
      expect(bx).toBeCloseTo(sx, 9)
      expect(by).toBeCloseTo(sy, 9)
    }
  })

  test('kOf', () => {
    const g = computeGeometry(1440, 900)
    expect(kOf(g, 0)).toBe(1)
    expect(kOf(g, -g.P)).toBeCloseTo(2, 9)
  })
})

describe('bounds', () => {
  test('screen bounds keep a block between the walls, under the ceiling and above the floor', () => {
    const g = computeGeometry(1440, 900)
    const z = -200, ext = 120, hh = 80
    const b = screenBounds(g, z, ext, hh)
    expect(b.minX).toBeGreaterThanOrEqual(toScreen(g, g.Xl + ext, 0, z)[0] - 1e-9)
    expect(b.maxX).toBeLessThanOrEqual(1440 - 30)
    expect(b.minY).toBeGreaterThanOrEqual(20)
    expect(b.maxY).toBeCloseTo(toScreen(g, 0, g.Yf - hh - 40 * g.U, z)[1], 6)
    expect(b.minX).toBeLessThan(b.maxX)
    expect(b.minY).toBeLessThan(b.maxY)
  })

  test('clampToBounds after geometry change', () => {
    const big = computeGeometry(1440, 900)
    const body = { sx: 0, sy: 0, z: -200, ext: 60, hh: 40 }
    const bb = screenBounds(big, body.z, body.ext, body.hh)
    body.sx = bb.maxX; body.sy = bb.maxY
    const small = computeGeometry(390, 844)
    clampToBounds(body, small)
    const sb = screenBounds(small, body.z, body.ext, body.hh)
    expect(body.sx).toBeGreaterThanOrEqual(sb.minX)
    expect(body.sx).toBeLessThanOrEqual(sb.maxX)
    expect(body.sy).toBeGreaterThanOrEqual(sb.minY)
    expect(body.sy).toBeLessThanOrEqual(sb.maxY)
  })
})
