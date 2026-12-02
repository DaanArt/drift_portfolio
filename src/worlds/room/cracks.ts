// Cracks on the HeadsUp block's faces. Each face keeps its crack state; painting turns that into a
// texture (dark lines with a light lip) and a CSS mask (see-through where the concrete has opened).
import type { SeamFace } from './box.ts'

interface CrackPath { pts: [number, number][]; w: number }
interface Spall { x: number; y: number; pts: [number, number][] }
export interface CrackState { face: SeamFace; cracks: CrackPath[]; spalls: Spall[]; band: number; bandOff: number[] }

const S = 2 // canvas pixels per CSS pixel

export function crackState(face: SeamFace): CrackState {
  return { face, cracks: [], spalls: [], band: 0, bandOff: Array.from({ length: Math.ceil(face.fh / 6) + 2 }, () => 0.4 + Math.random()) }
}

function crackPath(face: SeamFace, fromSeam: boolean): CrackPath {
  const { fw, fh } = face
  let x: number, y: number, a: number
  if (fromSeam && face.seam) {
    x = face.seam === 'R' ? fw : 0; y = fh * (0.15 + Math.random() * 0.7)
    a = (face.seam === 'R' ? Math.PI : 0) + (Math.random() - 0.5) * 1.2
  } else {
    const e = Math.random() * 4 | 0
    x = e === 1 ? fw : e === 3 ? 0 : Math.random() * fw
    y = e === 0 ? 0 : e === 2 ? fh : Math.random() * fh
    a = Math.atan2(fh / 2 - y, fw / 2 - x) + (Math.random() - 0.5)
  }
  const pts: [number, number][] = [[x, y]]
  const n = 6 + Math.random() * 10 | 0
  for (let i = 0; i < n; i++) { a += (Math.random() - 0.5) * 0.9; x += Math.cos(a) * 7; y += Math.sin(a) * 7; pts.push([x, y]) }
  return { pts, w: 0.6 }
}

/** First crack: hairlines from the seam. */
export function crackLevel1(c: CrackState): void {
  const f = c.face
  c.cracks.push(crackPath(f, true))
  if (Math.random() < 0.6) c.cracks.push(crackPath(f, !f.seam ? false : Math.random() < 0.5))
  c.band = 1.5
}

/** Second crack: wider cracks, the seam opens, chips break out along it. */
export function crackLevel2(c: CrackState): void {
  const f = c.face
  c.cracks.forEach(k => { k.w = 1.1 + Math.random() * 1.1 })
  const extra = [crackPath(f, true), crackPath(f, false)]
  extra.forEach(k => { k.w = 1 + Math.random() })
  c.cracks.push(...extra)
  c.band = 7
  if (f.seam) for (let i = 0; i < 3; i++) {
    const ex = f.seam === 'R' ? f.fw : 0, inward = f.seam === 'R' ? -1 : 1, rr = 5 + Math.random() * 9
    c.spalls.push({
      x: ex + inward * (6 + Math.random() * 8), y: f.fh * (0.1 + Math.random() * 0.8),
      pts: Array.from({ length: 6 }, (_, j) => [Math.cos(j / 6 * 6.28) * rr * (0.6 + Math.random() * 0.6), Math.sin(j / 6 * 6.28) * rr * (0.6 + Math.random() * 0.6)] as [number, number]),
    })
  }
}

export function paintFace(c: CrackState, base: HTMLCanvasElement, blockH: number): void {
  const f = c.face, cw = f.fw * S, ch = f.fh * S
  const tex = document.createElement('canvas'); tex.width = cw; tex.height = ch
  const t = tex.getContext('2d')!
  t.drawImage(base, f.srcX * base.width, 0, base.width * 0.5, base.height * (f.fh / blockH) * 0.7, 0, 0, cw, ch)
  const mask = document.createElement('canvas'); mask.width = cw; mask.height = ch
  const m = mask.getContext('2d')!
  m.fillStyle = '#fff'; m.fillRect(0, 0, cw, ch)
  m.globalCompositeOperation = 'destination-out'

  const line = (ctx: CanvasRenderingContext2D, pts: [number, number][], w: number, style: string) => {
    ctx.strokeStyle = style; ctx.lineWidth = w * S; ctx.lineCap = 'round'; ctx.lineJoin = 'round'
    ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x * S, y * S) : ctx.moveTo(x * S, y * S))); ctx.stroke()
  }
  for (const k of c.cracks) {
    line(t, k.pts.map(([x, y]) => [x + 0.7, y + 0.7]), k.w * 0.6 + 0.6, 'rgba(255,252,245,.35)')
    line(t, k.pts, k.w * 0.7 + 0.7, 'rgba(38,34,29,.75)')
    if (k.w > 0.9) line(m, k.pts, k.w, '#000')
  }
  if (f.seam && c.band > 0) {
    const ex = f.seam === 'R' ? f.fw : 0, inward = f.seam === 'R' ? -1 : 1
    const poly = c.bandOff.map((o, i) => [ex + inward * c.band * o, Math.min(f.fh, i * 6)] as [number, number])
    const shape = (ctx: CanvasRenderingContext2D) => {
      ctx.beginPath(); ctx.moveTo((ex - inward * 3) * S, 0)
      poly.forEach(([x, y]) => ctx.lineTo(x * S, y * S))
      ctx.lineTo((ex - inward * 3) * S, f.fh * S); ctx.closePath()
    }
    t.fillStyle = 'rgba(30,27,23,.85)'; t.save(); t.translate(inward * 2.5 * S, 0); shape(t); t.fill(); t.restore()
    m.fillStyle = '#000'; shape(m); m.fill()
  }
  for (const sp of c.spalls) {
    t.fillStyle = 'rgba(30,27,23,.8)'; t.beginPath()
    sp.pts.forEach(([x, y], i) => { const X = (sp.x + x * 1.25) * S, Y = (sp.y + y * 1.25) * S; if (i) t.lineTo(X, Y); else t.moveTo(X, Y) }); t.fill()
    m.fillStyle = '#000'; m.beginPath()
    sp.pts.forEach(([x, y], i) => { const X = (sp.x + x) * S, Y = (sp.y + y) * S; if (i) m.lineTo(X, Y); else m.moveTo(X, Y) }); m.fill()
  }
  f.el.style.backgroundImage = `url(${tex.toDataURL('image/jpeg', 0.88)})`
  const mu = `url(${mask.toDataURL()})`
  f.el.style.setProperty('-webkit-mask-image', mu)
  f.el.style.setProperty('mask-image', mu)
}
