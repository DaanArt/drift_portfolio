// CSS-3D boxes: plain blocks, and the HeadsUp block built from two half-boxes that can split.

export interface Face { el: HTMLElement; ang: number | 'top' | 'bottom' }

const TOP_SHADE = 'rgba(255,255,255,.18)'
const BOTTOM_SHADE = 'linear-gradient(rgba(95,70,45,.42), rgba(60,45,30,.55))'

export function faceEl(parent: HTMLElement, pw: number, ph: number, fw: number, fh: number, transform: string, cls = 'face'): HTMLElement {
  const f = document.createElement('div')
  f.className = cls
  Object.assign(f.style, { width: fw + 'px', height: fh + 'px', left: (pw - fw) / 2 + 'px', top: (ph - fh) / 2 + 'px', transform })
  parent.appendChild(f)
  return f
}

function boxEl(W: number, H: number, cls = 'box'): HTMLElement {
  const el = document.createElement('div')
  el.className = cls
  Object.assign(el.style, { width: W + 'px', height: H + 'px', marginLeft: -W / 2 + 'px', marginTop: -H / 2 + 'px' })
  return el
}

function shadeTopBottom(f: HTMLElement, ang: Face['ang']) {
  if (ang === 'top') f.style.setProperty('--shade', TOP_SHADE)
  if (ang === 'bottom') f.style.setProperty('--shade', BOTTOM_SHADE)
}

/** A closed block with one texture on all six faces. */
export function makeBlock(W: number, H: number, D: number, texture: string): { el: HTMLElement; faces: Face[] } {
  const el = boxEl(W, H)
  const specs: [number, number, string, Face['ang']][] = [
    [W, H, `translateZ(${D / 2}px)`, 0],
    [D, H, `rotateY(90deg) translateZ(${W / 2}px)`, 90],
    [W, H, `rotateY(180deg) translateZ(${D / 2}px)`, 180],
    [D, H, `rotateY(-90deg) translateZ(${W / 2}px)`, 270],
    [W, D, `rotateX(90deg) translateZ(${H / 2}px)`, 'top'],
    [W, D, `rotateX(-90deg) translateZ(${H / 2}px)`, 'bottom'],
  ]
  const faces = specs.map(([fw, fh, t, ang]) => {
    const f = faceEl(el, W, H, fw, fh, t)
    f.style.backgroundImage = texture
    shadeTopBottom(f, ang)
    return { el: f, ang }
  })
  return { el, faces }
}

export interface SeamFace extends Face { fw: number; fh: number; seam: 'L' | 'R' | null; srcX: number }
export interface Half { el: HTMLElement; s: -1 | 1; fracture: HTMLElement; faces: SeamFace[] }

/**
 * The HeadsUp block: two halves (s = −1 left, +1 right), each with an outer skin, a dark inside
 * (seen through cracks) and a fracture surface that only shows once they split.
 * `seam` says which edge of a face touches the middle seam; `srcX` where to sample the shared texture.
 */
export function makeSplitBlock(W: number, H: number, D: number, fractureTexture: (s: -1 | 1) => string): { el: HTMLElement; halves: Half[] } {
  const el = boxEl(W, H)
  const halves: Half[] = ([-1, 1] as const).map(s => {
    const hw = W / 2
    const half = document.createElement('div')
    half.className = 'half'
    Object.assign(half.style, { width: hw + 'px', height: H + 'px', left: (W - hw) / 2 + 'px', transform: `translateX(${s * hw / 2}px)` })
    el.appendChild(half)
    const near = s < 0 ? 'R' : 'L', far = s < 0 ? 'L' : 'R'
    const specs: { fw: number; fh: number; t: string; ang: Face['ang']; seam: 'L' | 'R' | null; srcX: number }[] = [
      { fw: hw, fh: H, t: `translateZ(${D / 2}px)`, ang: 0, seam: near, srcX: s < 0 ? 0 : 0.5 },
      { fw: hw, fh: H, t: `rotateY(180deg) translateZ(${D / 2}px)`, ang: 180, seam: far, srcX: s < 0 ? 0.5 : 0 },
      { fw: hw, fh: D, t: `rotateX(90deg) translateZ(${H / 2}px)`, ang: 'top', seam: near, srcX: s < 0 ? 0 : 0.5 },
      { fw: hw, fh: D, t: `rotateX(-90deg) translateZ(${H / 2}px)`, ang: 'bottom', seam: near, srcX: s < 0 ? 0 : 0.5 },
      { fw: D, fh: H, t: `rotateY(${s < 0 ? -90 : 90}deg) translateZ(${hw / 2}px)`, ang: s < 0 ? 270 : 90, seam: null, srcX: 0.25 },
    ]
    const faces = specs.map(sp => {
      // the dark inside, one pixel in, facing inward
      faceEl(half, hw, H, sp.fw, sp.fh, sp.t.replace(/translateZ\(([\d.]+)px\)/, (_m, v) => `translateZ(${Number(v) - 1}px)`) + ' rotateY(180deg)', 'inner')
      const f = faceEl(half, hw, H, sp.fw, sp.fh, sp.t)
      shadeTopBottom(f, sp.ang)
      return { el: f, ang: sp.ang, fw: sp.fw, fh: sp.fh, seam: sp.seam, srcX: sp.srcX }
    })
    const fracture = faceEl(half, hw, H, D, H, `rotateY(${s < 0 ? 90 : -90}deg) translateZ(${hw / 2}px)`)
    fracture.style.backgroundImage = fractureTexture(s)
    fracture.style.display = 'none'
    return { el: half, s, fracture, faces }
  })
  return { el, halves }
}

/** Side faces get darker the more they face away from the light (from yaw 25°). */
export function shadeFaces(faces: Face[], yaw: number): void {
  for (const f of faces) {
    if (typeof f.ang !== 'number') continue
    const a = (yaw + f.ang - 25) * Math.PI / 180
    f.el.style.setProperty('--shade', `rgba(25,22,18,${(0.02 + 0.18 * (1 - Math.cos(a)) / 2).toFixed(3)})`)
  }
}
