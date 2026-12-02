// The room photo, measured, and the 3D camera matched to it.
//
// In the photo (2432 × 1746 px) the floor lines along the left and right walls meet at the vanishing
// point; the back wall's floor line is level. The CSS perspective origin is put on that point, so the
// plane y = Yf (the 3D floor) projects exactly onto the photo's floor, and x = Xl / Xr onto its walls.
// To use another photo: fit the two baseboard lines and the back-wall floor line, update PHOTO, run
// the geometry tests and check the markers with ?debug=floor.

export const PHOTO = {
  w: 2432, h: 1746,
  vpx: 1677.1, vpy: 1343.2,          // vanishing point
  backFloor: 1434.8,                 // back wall meets floor (y)
  wallTop: 960,                      // back wall meets ceiling cove (y)
  left: { m: -0.2091, b: 1693.9 },   // left floor line y = m·x + b
  right: { m: 0.2325, b: 953.2 },    // right floor line
} as const

const REF_S = 0.6158        // photo scale the tuning numbers were made at (1440 × 900 with a 4 % bleed)
const FOCAL = 1786          // perspective distance in photo px
const CAMERA_HEIGHT = 309   // camera above the floor in photo px

export interface Geometry {
  viewW: number; viewH: number
  s: number
  img: { left: number; top: number; width: number; height: number }
  Ox: number; Oy: number
  P: number
  F: number
  Yf: number; Yc: number; Xl: number; Xr: number
  U: number
  sizeScale: number
}

export function computeGeometry(viewW: number, viewH: number): Geometry {
  const s = Math.max(viewW / PHOTO.w, viewH / PHOTO.h)
  const width = PHOTO.w * s, height = PHOTO.h * s
  const top = Math.min(0, (viewH - height) * 0.7)
  let left = Math.min(0, (viewW - width) / 2)
  const vp = left + PHOTO.vpx * s
  if (vp < 0.35 * viewW || vp > 0.65 * viewW) {
    // narrow screens: keep the vanishing point in the middle, the photo still covering the screen
    left = Math.min(0, Math.max(viewW - width, viewW / 2 - PHOTO.vpx * s))
  }
  const Ox = left + PHOTO.vpx * s, Oy = top + PHOTO.vpy * s
  const F = CAMERA_HEIGHT * s
  const U = s / REF_S
  return {
    viewW, viewH, s,
    img: { left, top, width, height },
    Ox, Oy,
    P: FOCAL * s,
    F,
    Yf: Oy + F,
    Yc: Oy - F * (PHOTO.vpy - PHOTO.wallTop) / (PHOTO.backFloor - PHOTO.vpy),
    // a floor point at any depth satisfies (x − Ox)/(y − Oy) = (X − Ox)/F, and on a floor line dx/dy = 1/m
    Xl: Ox + F / PHOTO.left.m,
    Xr: Ox + F / PHOTO.right.m,
    U,
    sizeScale: Math.min(U, viewW / 800),
  }
}

/** World offset from the origin = screen offset × k at depth z. */
export const kOf = (g: Geometry, z: number) => (g.P - z) / g.P

export function toWorld(g: Geometry, sx: number, sy: number, z: number): [number, number] {
  const k = kOf(g, z)
  return [g.Ox + (sx - g.Ox) * k, g.Oy + (sy - g.Oy) * k]
}

export function toScreen(g: Geometry, wx: number, wy: number, z: number): [number, number] {
  const k = kOf(g, z)
  return [g.Ox + (wx - g.Ox) / k, g.Oy + (wy - g.Oy) / k]
}

/** Screen y of the floor at depth z. */
export const floorAt = (g: Geometry, z: number) => g.Oy + g.F / kOf(g, z)

/** Where a block's centre may be on screen at depth z: inside the walls, under the ceiling, above the floor, on screen. */
export function screenBounds(g: Geometry, z: number, ext: number, hh: number) {
  return {
    minX: Math.max(30, toScreen(g, g.Xl + ext, 0, z)[0]),
    maxX: Math.min(g.viewW - 30, toScreen(g, g.Xr - ext, 0, z)[0]),
    minY: Math.max(20, toScreen(g, 0, g.Yc + hh, z)[1]),
    maxY: toScreen(g, 0, g.Yf - hh - 40 * g.U, z)[1],
  }
}

export function clampToBounds(body: { sx: number; sy: number; z: number; ext: number; hh: number }, g: Geometry): void {
  const b = screenBounds(g, body.z, body.ext, body.hh)
  body.sx = Math.min(b.maxX, Math.max(b.minX, body.sx))
  body.sy = Math.min(b.maxY, Math.max(b.minY, body.sy))
}
