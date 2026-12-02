// Shadows are flat planes lying on the 3D floor (y = Yf), so they land on the photo's floor.
import type { Geometry } from './geometry.ts'

export function makeShadow(world: HTMLElement, w: number, d: number): HTMLElement {
  const e = document.createElement('div')
  e.className = 'shadow3'
  Object.assign(e.style, { width: w + 'px', height: d + 'px', marginLeft: -w / 2 + 'px', marginTop: -d / 2 + 'px', opacity: '0' })
  world.appendChild(e)
  return e
}

/** Softer and wider the higher the object floats; `fade` scales the opacity (0 hides it). */
export function placeShadow(g: Geometry, e: HTMLElement, wx: number, wy: number, z: number, yawDeg: number, fade = 1): void {
  const t = Math.min(1, Math.max(0, g.Yf - wy) / (g.Yf - g.Yc))
  e.style.transform = `translate3d(${wx}px, ${g.Yf}px, ${z}px) rotateX(90deg) rotateZ(${-yawDeg}deg) scale(${1 + t * 0.9})`
  e.style.opacity = ((1 - 0.5 * t) * fade).toFixed(3)
}
