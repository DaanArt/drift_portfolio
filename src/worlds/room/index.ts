// World 1, the room: concrete blocks float in an empty gallery. One holds the work. Herd the blocks
// into it to crack it open; the head emerges, moves to the centre and grows into the work's video.
import type { Rect } from '../../shared/rect.ts'
import { toRect } from '../../shared/rect.ts'
import type { HandoffTarget, StartWorld } from '../world.ts'
import { makeBlock, makeSplitBlock, shadeFaces, type Face } from './box.ts'
import { brokenCanvas, concreteCanvas } from './concrete.ts'
import { crackLevel1, crackLevel2, crackState, paintFace } from './cracks.ts'
import { Effects } from './effects.ts'
import { clampToBounds, computeGeometry, floorAt, kOf, screenBounds, toWorld, type Geometry } from './geometry.ts'
import { advance, centerProgress, mergeProgress, newStory, registerHit, stopStory, STORY } from './hero.ts'
import { stepBodies, type Body } from './physics.ts'
import { makeShadow, placeShadow } from './shadow.ts'
import './room.css'

declare global {
  interface Window { __room?: RoomTestHooks }
}

export interface RoomTestHooks {
  hit(): void
  geometry(): Geometry
  lastFrame(): Rect | null
  /** each live block's centre and the bounds it must stay in (test only) */
  blocks(): { sx: number; sy: number; minX: number; maxX: number; minY: number; maxY: number }[]
}

interface Block extends Body { el: HTMLElement; faces: Face[]; shadow: HTMLElement; W: number; H: number; D: number; shake: number }
interface HalfState { el: HTMLElement; s: -1 | 1; shadow: HTMLElement; x: number; y: number; z: number; rx: number; ry: number; rz: number; dir: number[]; w: number[] }

const DECOYS = [
  { W: 150, H: 170, D: 140, fx: 0.30, fy: 0.26, z: -320 },
  { W: 260, H: 100, D: 120, fx: 0.74, fy: 0.20, z: -380 },
  { W: 130, H: 130, D: 130, fx: 0.86, fy: 0.50, z: -160 },
]
const HERO = { W: 300, H: 210, D: 200, fx: 0.48, fy: 0.40, z: -200 }
const HEAD_FRAME_H = 268                    // the first video frame's height, in reference px
const FACE_X = 0.52, FACE_Y = 0.667         // where the face sits in that 480 × 720 frame

const ease = (p: number) => (p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2)

function div(cls: string): HTMLDivElement { const d = document.createElement('div'); d.className = cls; return d }

export const startRoom: StartWorld = ctx => {
  const root = div('room')
  const photo = document.createElement('img'); photo.className = 'photo'; photo.alt = ''; photo.src = ctx.world.media.room
  const scene = div('scene'), world = div('world'); scene.appendChild(world)
  const fxCanvas = document.createElement('canvas'); fxCanvas.className = 'fx'
  const hint = div('hint'); hint.textContent = ctx.world.hint
  const vignette = div('vignette')
  const merge = div('merge'); const mergeImg = document.createElement('img'); mergeImg.alt = ''; mergeImg.src = ctx.work.firstFrame; merge.appendChild(mergeImg)
  const title = document.createElement('h1'); title.className = 'title'; title.textContent = ctx.work.title
  root.append(photo, scene, fxCanvas, hint, vignette, merge, title)
  ctx.container.appendChild(root)

  let g = computeGeometry(innerWidth, innerHeight)
  const effects = new Effects(fxCanvas)
  const sz = g.sizeScale, U = g.U   // object sizes and depths are fixed when the room is built
  let markers: HTMLElement[] = []

  function applyGeometry() {
    Object.assign(photo.style, { left: g.img.left + 'px', top: g.img.top + 'px', width: g.img.width + 'px', height: g.img.height + 'px' })
    scene.style.perspective = g.P + 'px'
    scene.style.perspectiveOrigin = `${g.Ox}px ${g.Oy}px`
    effects.resize(g.viewW, g.viewH)
    if (ctx.debug.floor) {
      markers.forEach(m => m.remove())
      markers = []
      for (let z = 400; z >= -3000; z -= 200) {
        for (const [x, c] of [[g.Xl, 'red'], [g.Xr, 'red'], [(g.Xl + g.Xr) / 2, 'blue']] as const) {
          const m = div('marker'); m.style.background = c; m.dataset.edge = c
          m.style.transform = `translate3d(${x}px, ${g.Yf}px, ${z}px)`
          world.appendChild(m); markers.push(m)
        }
      }
    }
  }
  applyGeometry()

  // ---- blocks ----
  function body(spec: typeof HERO, el: HTMLElement, faces: Face[], hero: boolean, id: string): Block {
    const W = spec.W * sz, H = spec.H * sz, D = spec.D * sz, z = spec.z * U
    const b: Block = {
      id, hero, el, faces, W, H, D, shake: 0,
      sx: spec.fx * g.viewW, sy: spec.fy * g.viewH, vx: (Math.random() - 0.5) * 30, vy: (Math.random() - 0.5) * 20,
      z, r: Math.max(W, D) * 0.55 / kOf(g, z), mass: W * H * D / 1e6, ext: Math.max(W, D) * 0.62, hh: H * 0.62,
      yaw: Math.random() * 360, yawV: (Math.random() - 0.5) * 10, ph: Math.random() * 7,
      shadow: makeShadow(world, W * 1.3, D * 1.3),
    }
    clampToBounds(b, g)
    return b
  }
  const decoys: Block[] = DECOYS.map((spec, i) => {
    const tex = `url(${concreteCanvas(300 + i * 91).toDataURL('image/jpeg', 0.85)})`
    const { el, faces } = makeBlock(spec.W * sz, spec.H * sz, spec.D * sz, tex)
    world.appendChild(el)
    return body(spec, el, faces, false, `decoy${i}`)
  })
  const heroBase = concreteCanvas(4242, 600)
  const split = makeSplitBlock(HERO.W * sz, HERO.H * sz, HERO.D * sz, s => `url(${brokenCanvas(77 + s).toDataURL('image/jpeg', 0.85)})`)
  world.appendChild(split.el)
  const heroFaces = split.halves.flatMap(h => h.faces)
  const hero = body(HERO, split.el, heroFaces, true, 'hero')
  const cracks = heroFaces.map(crackState)
  cracks.forEach(c => paintFace(c, heroBase, hero.H))
  const bodies = [...decoys, hero]

  // ---- the head inside ----
  const HH = HEAD_FRAME_H * sz, HW = HH * 480 / 720, HEAD_HALF = HW * 0.43
  const head = div('head')
  Object.assign(head.style, { width: HW + 'px', height: HH + 'px', marginLeft: -HW * FACE_X + 'px', marginTop: -HH * FACE_Y + 'px' })
  const headImg = document.createElement('img'); headImg.alt = ctx.work.introAlt; headImg.src = ctx.work.firstFrame; head.appendChild(headImg)
  world.appendChild(head)
  const headShadow = makeShadow(world, HW * 0.75, HW * 0.6)

  // ---- story ----
  const story = newStory()
  let T = 0, splitT = 0, stopped = false, raf = 0, last = performance.now()
  let pointer: { x: number; y: number } | null = null
  let frozen = { wx: 0, wy: 0, yaw: 0 }
  let hx = 0, hy = 0, baseHy = 0, c0 = [0, 0]
  let halves: HalfState[] = []
  let target: HandoffTarget | null = null
  let s0: Rect | null = null
  let lastFrame: Rect | null = null

  const floorNear = (z: number, jitter: number) => () => floorAt(g, z + (Math.random() - 0.5) * jitter * U)

  function onCrack(ev: 'crack1' | 'crack2' | 'split', x: number, y: number) {
    hero.shake = 1
    effects.dust(x, y, 18, 110, floorNear(hero.z, 160))
    if (ev === 'crack1') { hint.style.opacity = '0'; cracks.forEach(crackLevel1) }
    if (ev === 'crack2') cracks.forEach(crackLevel2)
    if (ev === 'split') return splitHero()
    cracks.forEach(c => paintFace(c, heroBase, hero.H))
  }

  function splitHero() {
    const bob = Math.sin(T * 0.6 + hero.ph) * 8 * U
    const [wx, wy] = toWorld(g, hero.sx, hero.sy + bob, hero.z)
    frozen = { wx, wy, yaw: hero.yaw }
    hx = hero.sx; hy = baseHy = hero.sy + bob
    hero.shadow.style.opacity = '0'
    halves = split.halves.map(h => {
      h.fracture.style.display = ''
      const dir = [h.s * (0.85 + Math.random() * 0.3), (Math.random() - 0.5) * 0.5, (Math.random() - 0.5) * 0.7]
      const len = Math.hypot(...dir)
      return {
        el: h.el, s: h.s, shadow: makeShadow(world, hero.W / 2 * 1.3, hero.D * 1.3),
        x: h.s * hero.W / 4, y: 0, z: 0, rx: 0, ry: 0, rz: 0, dir: dir.map(v => v / len),
        w: [(Math.random() - 0.5) * 16, h.s * (4 + Math.random() * 8), h.s * (3 + Math.random() * 6)],
      }
    })
    effects.dust(hero.sx, hero.sy, 50, 220, floorNear(hero.z, 160))
    effects.chunks(hero.sx, hero.sy, 16, 1 / kOf(g, hero.z) * sz, floorNear(hero.z, 200))
  }

  const halvesClear = () => halves.length > 0 && halves.every(h => Math.abs(h.x) - hero.W / 4 > HEAD_HALF + STORY.FREE_MARGIN * sz)

  function startMerge() {
    target = ctx.prepareHandoff()
    s0 = toRect(head.getBoundingClientRect())
    // take over the head's exact box in this same frame, so nothing jumps
    Object.assign(merge.style, { left: s0.left + 'px', top: s0.top + 'px', width: s0.width + 'px', height: s0.height + 'px' })
    head.style.visibility = 'hidden'
    merge.style.display = 'block'
  }

  function renderBlock(b: Block) {
    b.shake *= Math.pow(0.02, 1 / 60)
    const bob = Math.sin(T * 0.6 + b.ph) * 8 * U
    const jx = (Math.random() - 0.5) * 10 * b.shake, jy = (Math.random() - 0.5) * 10 * b.shake
    const [wx, wy] = toWorld(g, b.sx + jx, b.sy + bob + jy, b.z)
    b.el.style.transform = `translate3d(${wx}px, ${wy}px, ${b.z}px) rotateX(${Math.sin(T * 0.4 + b.ph) * 2 + b.vy * 0.01}deg) rotateZ(${-b.vx * 0.008}deg) rotateY(${b.yaw}deg)`
    shadeFaces(b.faces, b.yaw)
    placeShadow(g, b.shadow, wx, wy, b.z, b.yaw)
    if (b.hero) head.style.transform = `translate3d(${wx}px, ${wy}px, ${b.z}px)`
  }

  function renderAfterSplit(dt: number) {
    splitT += dt
    split.el.style.transform = `translate3d(${frozen.wx}px, ${frozen.wy}px, ${hero.z}px) rotateY(${frozen.yaw}deg)`
    const fade = story.phase === 'merge' || story.phase === 'done' ? 1 - Math.min(1, mergeProgress(story) * 1.12) : 1
    const ya = frozen.yaw * Math.PI / 180
    for (const h of halves) {
      const sp = Math.min(55, 6 + splitT * 16) * U, spin = Math.min(1, splitT / 4)
      h.x += h.dir[0] * sp * dt; h.y += h.dir[1] * sp * dt; h.z += h.dir[2] * sp * dt
      h.rx += h.w[0] * spin * dt; h.ry += h.w[1] * spin * dt; h.rz += h.w[2] * spin * dt
      h.el.style.transform = `translate3d(${h.x}px, ${h.y}px, ${h.z}px) rotateX(${h.rx}deg) rotateY(${h.ry}deg) rotateZ(${h.rz}deg)`
      // where this half is in the room (its local position turned by the block's yaw)
      placeShadow(g, h.shadow, frozen.wx + h.x * Math.cos(ya) + h.z * Math.sin(ya), frozen.wy + h.y, hero.z - h.x * Math.sin(ya) + h.z * Math.cos(ya), frozen.yaw + h.ry, fade)
    }
    if (story.phase === 'split') {
      hy = baseHy + Math.sin(T * 0.8) * 5 * Math.min(1, splitT) * U
    } else if (story.phase === 'toCenter') {
      const e = ease(centerProgress(story))
      hx = c0[0] + (g.viewW / 2 - c0[0]) * e
      hy = c0[1] + (g.viewH / 2 - c0[1]) * e + Math.sin(T * 0.8) * 5 * (1 - e) * U
    }
    if (story.phase === 'merge' || story.phase === 'done') {
      if (!target || !s0) return
      const p = mergeProgress(story), e = ease(p), t = target.video
      Object.assign(merge.style, {
        left: s0.left + (t.left - s0.left) * e + 'px', top: s0.top + (t.top - s0.top) * e + 'px',
        width: s0.width + (t.width - s0.width) * e + 'px', height: s0.height + (t.height - s0.height) * e + 'px',
      })
      const dk = Math.min(1, p * 1.12), a = 78 * (1 - dk) - 28
      vignette.style.opacity = String(Math.min(1, p * 4))
      vignette.style.background = `radial-gradient(ellipse at 50% 50%, rgba(0,0,0,0) ${a}%, #000 ${a + 28}%)`
      headShadow.style.opacity = String(0.7 * (1 - dk))
      if (p > 0.72) { Object.assign(title.style, { left: target.title.left + 'px', top: target.title.top + 'px' }); title.style.opacity = '1' }
    } else {
      const [wx, wy] = toWorld(g, hx, hy, hero.z)
      head.style.transform = `translate3d(${wx}px, ${wy}px, ${hero.z}px)`
      placeShadow(g, headShadow, wx, wy, hero.z, 0, 0.7)
    }
  }

  function frame(now: number) {
    if (stopped) return
    const dt = Math.min(0.033, (now - last) / 1000); last = now; T += dt
    const whole = story.phase === 'whole'
    const live = whole ? bodies : decoys
    const obstacles: Body[] = story.phase === 'split' || story.phase === 'toCenter'
      ? [{ id: 'head', hero: false, sx: hx, sy: hy, vx: 0, vy: 0, z: hero.z, r: HW * 0.45 / kOf(g, hero.z), mass: 1, ext: 0, hh: 0, yaw: 0, yawV: 0, ph: 0, fixed: true }]
      : []
    for (const hit of stepBodies(live, obstacles, dt, T, pointer, g)) {
      const ev = registerHit(story, hit, T)
      if (ev) onCrack(ev, hit.x, hit.y)
      else if (hit.vrel > 60) effects.dust(hit.x, hit.y, 4, 40, floorNear(hit.a.z, 160))
    }
    for (const b of live) renderBlock(b)
    if (!whole) renderAfterSplit(dt)

    const ev = advance(story, dt, halvesClear())
    if (ev === 'startCenter') c0 = [hx, hy]
    if (ev === 'startMerge') startMerge()
    if (ev === 'handoff') {
      lastFrame = toRect(merge.getBoundingClientRect())
      ctx.handoff()
      return
    }
    effects.draw(dt)
    raf = requestAnimationFrame(frame)
  }

  // ---- input and resize ----
  const onMove = (e: PointerEvent) => { pointer = { x: e.clientX, y: e.clientY } }
  const onUp = (e: PointerEvent) => { if (e.pointerType !== 'mouse') pointer = null }
  const onGone = () => { pointer = null }
  let resizeTimer = 0
  const onResize = () => {
    window.clearTimeout(resizeTimer)
    resizeTimer = window.setTimeout(() => {
      g = computeGeometry(innerWidth, innerHeight)
      applyGeometry()
      for (const b of bodies) { b.r = Math.max(b.W, b.D) * 0.55 / kOf(g, b.z); clampToBounds(b, g) }
      if (target) target = ctx.prepareHandoff()
    }, 100)
  }
  window.addEventListener('pointermove', onMove)
  window.addEventListener('pointerdown', onMove)
  window.addEventListener('pointerup', onUp)
  window.addEventListener('pointercancel', onGone)
  document.documentElement.addEventListener('pointerleave', onGone)
  window.addEventListener('blur', onGone)
  window.addEventListener('resize', onResize)

  if (ctx.debug.test) {
    window.__room = {
      hit() {
        if (story.phase !== 'whole') return
        story.cooldownUntil = -Infinity
        const ev = registerHit(story, { a: decoys[0], b: hero, vrel: 1000, x: hero.sx, y: hero.sy }, T)
        if (ev) onCrack(ev, hero.sx, hero.sy)
      },
      geometry: () => g,
      lastFrame: () => lastFrame,
      blocks: () => (story.phase === 'whole' ? bodies : decoys).map(b => ({ sx: b.sx, sy: b.sy, ...screenBounds(g, b.z, b.ext, b.hh) })),
    }
  }

  raf = requestAnimationFrame(frame)

  return {
    stop() {
      if (stopped) return
      stopped = true
      cancelAnimationFrame(raf)
      window.clearTimeout(resizeTimer)
      stopStory(story)
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerdown', onMove)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', onGone)
      document.documentElement.removeEventListener('pointerleave', onGone)
      window.removeEventListener('blur', onGone)
      window.removeEventListener('resize', onResize)
      root.remove()
      if (ctx.debug.test) {
        // keep lastFrame readable for tests after the handoff
        const frameAtHandoff = lastFrame
        window.__room = { hit() {}, geometry: () => g, lastFrame: () => frameAtHandoff, blocks: () => [] }
      }
    },
  }
}
