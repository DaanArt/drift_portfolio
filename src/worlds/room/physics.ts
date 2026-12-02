// The floating blocks: they flee from the pointer, drift, bounce off the room and off each other.
// Positions are on screen at each block's own depth z (depth stays fixed); bounds come from the room.
import { screenBounds, type Geometry } from './geometry.ts'

export interface Body {
  id: string; hero: boolean
  sx: number; sy: number; vx: number; vy: number
  z: number; r: number; mass: number; ext: number; hh: number
  yaw: number; yawV: number; ph: number
  fixed?: boolean
}

export interface Hit { a: Body; b: Body; vrel: number; x: number; y: number }

export const PHYS = { FLEE_EXTRA: 170, FLEE_FORCE: 5200, DRAG_PER_S: 0.7, MAX_SPEED: 900, BOUNCE: 0.6, IMPULSE: 1.5, MAX_DT: 0.033 } as const

function move(b: Body, dt: number, t: number, pointer: { x: number; y: number } | null, g: Geometry) {
  if (pointer) {
    const dx = b.sx - pointer.x, dy = b.sy - pointer.y, d = Math.hypot(dx, dy), R = b.r + PHYS.FLEE_EXTRA
    if (d < R && d > 0) {
      const f = PHYS.FLEE_FORCE * (1 - d / R) / Math.sqrt(b.mass)
      b.vx += dx / d * f * dt
      b.vy += dy / d * f * dt
      b.yawV += (dx > 0 ? 1 : -1) * 20 * dt
    }
  }
  b.vx += Math.sin(t * 0.3 + b.ph) * 6 * dt
  b.vy += Math.cos(t * 0.37 + b.ph) * 5 * dt
  const drag = Math.pow(PHYS.DRAG_PER_S, dt)
  b.vx *= drag; b.vy *= drag
  b.yawV *= Math.pow(0.6, dt)
  const sp = Math.hypot(b.vx, b.vy)
  if (sp > PHYS.MAX_SPEED) { b.vx *= PHYS.MAX_SPEED / sp; b.vy *= PHYS.MAX_SPEED / sp }
  b.sx += b.vx * dt; b.sy += b.vy * dt
  b.yaw += (4 + b.yawV) * dt

  const { minX, maxX, minY, maxY } = screenBounds(g, b.z, b.ext, b.hh)
  if (b.sx < minX) { b.sx = minX; b.vx = Math.abs(b.vx) * PHYS.BOUNCE }
  if (b.sx > maxX) { b.sx = maxX; b.vx = -Math.abs(b.vx) * PHYS.BOUNCE }
  if (b.sy < minY) { b.sy = minY; b.vy = Math.abs(b.vy) * PHYS.BOUNCE }
  if (b.sy > maxY) { b.sy = maxY; b.vy = -Math.abs(b.vy) * PHYS.BOUNCE }
}

export function stepBodies(bodies: Body[], obstacles: Body[], dt: number, t: number, pointer: { x: number; y: number } | null, g: Geometry): Hit[] {
  dt = Math.min(dt, PHYS.MAX_DT)
  for (const b of bodies) move(b, dt, t, pointer, g)

  const solids = [...bodies, ...obstacles]
  const hits: Hit[] = []
  for (let i = 0; i < solids.length; i++) for (let j = i + 1; j < solids.length; j++) {
    const a = solids[i], c = solids[j]
    if (a.fixed && c.fixed) continue
    const dx = c.sx - a.sx, dy = c.sy - a.sy, d = Math.hypot(dx, dy), min = a.r + c.r
    if (d >= min || d === 0) continue
    const nx = dx / d, ny = dy / d, overlap = min - d
    if (a.fixed) { c.sx += nx * overlap; c.sy += ny * overlap }
    else if (c.fixed) { a.sx -= nx * overlap; a.sy -= ny * overlap }
    else { a.sx -= nx * overlap / 2; a.sy -= ny * overlap / 2; c.sx += nx * overlap / 2; c.sy += ny * overlap / 2 }
    const vrel = (a.vx - c.vx) * nx + (a.vy - c.vy) * ny
    if (vrel <= 0) continue
    const im = (b: Body) => (b.fixed ? 0 : 1 / b.mass)
    const jimp = PHYS.IMPULSE * vrel / (im(a) + im(c))
    if (!a.fixed) { a.vx -= jimp * im(a) * nx; a.vy -= jimp * im(a) * ny; a.yawV += (Math.random() - 0.5) * vrel * 0.3 }
    if (!c.fixed) { c.vx += jimp * im(c) * nx; c.vy += jimp * im(c) * ny; c.yawV += (Math.random() - 0.5) * vrel * 0.3 }
    hits.push({ a, b: c, vrel, x: a.sx + nx * a.r, y: a.sy + ny * a.r })
  }
  return hits
}
