// Procedural concrete for the blocks (canvas), and the rough fracture surface inside a split.

export function rng(seed: number): () => number {
  let s = seed % 2147483647
  if (s <= 0) s += 2147483646
  return () => (s = (s * 16807) % 2147483647) / 2147483647
}

export function concreteCanvas(seed: number, N = 420): HTMLCanvasElement {
  const rnd = rng(seed), c = document.createElement('canvas')
  c.width = c.height = N
  const x = c.getContext('2d')!
  x.fillStyle = '#bdb9b1'; x.fillRect(0, 0, N, N)
  for (let i = 0; i < 70; i++) { // soft blotches
    const r = 30 + rnd() * 170, px = rnd() * N, py = rnd() * N, light = rnd() > 0.5
    const gr = x.createRadialGradient(px, py, 0, px, py, r)
    gr.addColorStop(0, light ? 'rgba(240,238,232,.18)' : 'rgba(70,66,60,.08)')
    gr.addColorStop(1, 'rgba(0,0,0,0)')
    x.fillStyle = gr; x.fillRect(0, 0, N, N)
  }
  for (let i = 0; i < 12; i++) { x.fillStyle = `rgba(60,58,54,${rnd() * 0.05})`; x.fillRect(rnd() * N, 0, 2 + rnd() * 9, N) } // pour streaks
  const img = x.getImageData(0, 0, N, N), d = img.data
  for (let i = 0; i < d.length; i += 4) { const n = (rnd() - 0.5) * 12; d[i] += n; d[i + 1] += n; d[i + 2] += n } // grain
  x.putImageData(img, 0, 0)
  for (let gx = 0; gx < 3; gx++) for (let gy = 0; gy < 3; gy++) { // formwork tie holes
    if (rnd() < 0.3) continue
    const hx = N / 6 + gx * N / 3 + (rnd() - 0.5) * 8, hy = N / 6 + gy * N / 3 + (rnd() - 0.5) * 8
    x.fillStyle = 'rgba(225,222,215,.35)'; x.beginPath(); x.arc(hx + 1, hy + 1.5, 4.5, 0, 7); x.fill()
    x.fillStyle = '#2e2c29'; x.beginPath(); x.arc(hx, hy, 3.2, 0, 7); x.fill()
  }
  return c
}

export function brokenCanvas(seed: number): HTMLCanvasElement {
  const rnd = rng(seed), N = 300, c = document.createElement('canvas')
  c.width = c.height = N
  const x = c.getContext('2d')!
  x.fillStyle = '#a9a49b'; x.fillRect(0, 0, N, N)
  for (let i = 0; i < 900; i++) {
    const s = 1 + rnd() * 6, v = 120 + rnd() * 90 | 0
    x.fillStyle = `rgba(${v},${v - 4},${v - 12},.7)`; x.beginPath(); x.arc(rnd() * N, rnd() * N, s, 0, 7); x.fill()
  }
  for (let i = 0; i < 40; i++) { x.fillStyle = 'rgba(40,36,30,.5)'; x.beginPath(); x.arc(rnd() * N, rnd() * N, 1 + rnd() * 2.5, 0, 7); x.fill() }
  return c
}
