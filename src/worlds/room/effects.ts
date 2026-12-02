// Dust, chips and chunks, drawn on a 2D canvas over the scene. Chips and chunks fall to the floor
// at their own depth and come to rest there.
interface Particle {
  kind: 'dust' | 'chip' | 'chunk'
  x: number; y: number; vx: number; vy: number; r: number
  rot: number; vr: number; life: number; decay: number; shade: number; floor: number
  pts?: [number, number][]
}

export class Effects {
  private parts: Particle[] = []
  private canvas: HTMLCanvasElement
  private ctx: CanvasRenderingContext2D
  private w = 0
  private h = 0
  constructor(canvas: HTMLCanvasElement) { this.canvas = canvas; this.ctx = canvas.getContext('2d')! }

  resize(w: number, h: number): void {
    const d = window.devicePixelRatio || 1
    this.w = w; this.h = h
    this.canvas.width = w * d; this.canvas.height = h * d
    this.canvas.style.width = w + 'px'; this.canvas.style.height = h + 'px'
    this.ctx.setTransform(d, 0, 0, d, 0, 0)
  }

  /** floorY(jitter) gives the screen y of the floor at the burst's depth ± jitter. */
  dust(x: number, y: number, n: number, power: number, floorY: () => number): void {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.28, s = Math.random() * power
      this.parts.push({ kind: 'dust', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 20, r: 3 + Math.random() * 8, rot: 0, vr: 0, life: 1, decay: 0.6 + Math.random() * 0.6, shade: 0, floor: Infinity })
    }
    for (let i = 0; i < n / 2; i++) {
      const a = Math.random() * 6.28, s = 60 + Math.random() * power * 2
      this.parts.push({ kind: 'chip', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 80, r: 1.5 + Math.random() * 2.5, rot: Math.random() * 7, vr: (Math.random() - 0.5) * 12, life: 1, decay: 0.5, shade: 150 + Math.random() * 50, floor: floorY() })
    }
  }

  chunks(x: number, y: number, n: number, size: number, floorY: () => number): void {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.28, s = 60 + Math.random() * 240
      this.parts.push({
        kind: 'chunk', x: x + (Math.random() - 0.5) * 40, y: y + (Math.random() - 0.5) * 60,
        vx: Math.cos(a) * s, vy: Math.sin(a) * s - 160, r: (4 + Math.random() * 12) * size,
        rot: Math.random() * 7, vr: (Math.random() - 0.5) * 8, life: 1, decay: 0.12, shade: 150 + Math.random() * 50, floor: floorY(),
        pts: Array.from({ length: 5 }, (_, j) => [Math.cos(j / 5 * 6.28) * (0.6 + Math.random() * 0.5), Math.sin(j / 5 * 6.28) * (0.6 + Math.random() * 0.5)] as [number, number]),
      })
    }
  }

  draw(dt: number): void {
    const fx = this.ctx
    fx.clearRect(0, 0, this.w, this.h)
    for (let i = this.parts.length - 1; i >= 0; i--) {
      const p = this.parts[i]
      p.life -= dt * p.decay
      if (p.life <= 0) { this.parts.splice(i, 1); continue }
      if (p.kind === 'dust') {
        p.vx *= 0.96; p.vy *= 0.96; p.x += p.vx * dt; p.y += p.vy * dt; p.r += dt * 14
        fx.fillStyle = `rgba(190,185,175,${p.life * 0.35})`; fx.beginPath(); fx.arc(p.x, p.y, p.r, 0, 7); fx.fill()
        continue
      }
      p.vy += 900 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt
      if (p.y > p.floor) { p.y = p.floor; p.vy *= -0.25; p.vx *= 0.6; p.vr *= 0.4; if (Math.abs(p.vy) < 30) p.vy = 0 }
      fx.save(); fx.translate(p.x, p.y); fx.rotate(p.rot); fx.globalAlpha = Math.min(1, p.life * 2)
      fx.fillStyle = `rgb(${p.shade},${p.shade - 3},${p.shade - 9})`
      if (p.pts) { fx.beginPath(); p.pts.forEach(([a, c], j) => (j ? fx.lineTo(a * p.r, c * p.r) : fx.moveTo(a * p.r, c * p.r))); fx.closePath(); fx.fill() }
      else fx.fillRect(-p.r, -p.r, p.r * 2, p.r * 2)
      fx.restore()
    }
  }
}
