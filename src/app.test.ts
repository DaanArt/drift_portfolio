// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { startApp } from './app.ts'
import type { Sequence, WorkContent, WorldContent } from './content.ts'
import type { StartWorld, WorldContext } from './worlds/world.ts'

const work: WorkContent = {
  slug: 'headsup', order: 1, title: 'HeadsUp', year: '2026', before: 'Freshly cast', after: 'Colonised',
  beforeImage: '/b.webp', beforeAlt: 'b', afterImage: '/a.webp', afterAlt: 'a',
  introVideo: '/i.mp4', introAlt: 'i', firstFrame: '/f.webp', processHtml: '<p>Process text</p>',
}
const world: WorldContent = { key: 'fake', order: 1, hint: 'hint', media: {} }
const seq: Sequence = { works: [work], worlds: [world] }
const debug = { test: false, floor: false }

let root: HTMLElement
let started: WorldContext[]
let stops: number
const fake: StartWorld = ctx => { started.push(ctx); ctx.container.appendChild(document.createElement('canvas')); return { stop: () => { stops++ } } }

function go(hash: string) {
  location.hash = hash
  window.dispatchEvent(new HashChangeEvent('hashchange'))
}
const workRoots = () => root.querySelectorAll('.work')

beforeEach(() => {
  history.replaceState(null, '', location.pathname)
  root = document.createElement('div')
  document.body.appendChild(root)
  started = []; stops = 0
  vi.spyOn(HTMLMediaElement.prototype, 'play').mockImplementation(() => Promise.resolve())
  vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {})
})
afterEach(() => { root.remove(); vi.restoreAllMocks() })

describe('startApp', () => {
  test('opening the site starts world 1', () => {
    const app = startApp(root, seq, { fake }, debug)
    expect(started).toHaveLength(1)
    expect(started[0].work.slug).toBe('headsup')
    expect(started[0].world.key).toBe('fake')
    expect(workRoots()).toHaveLength(0)
    app.destroy()
  })

  test('handoff shows the work without remounting', () => {
    const app = startApp(root, seq, { fake }, debug)
    const ctx = started[0]
    const target = ctx.prepareHandoff()
    expect(target.video).toBeDefined()
    expect(target.title).toBeDefined()
    const waiting = workRoots()[0] as HTMLElement
    expect(waiting.style.visibility).toBe('hidden')
    ctx.handoff()
    expect(location.hash).toBe('#/headsup')
    expect(stops).toBe(1)
    expect(workRoots()).toHaveLength(1)
    expect(workRoots()[0]).toBe(waiting)
    expect(waiting.style.visibility).not.toBe('hidden')
    expect(HTMLMediaElement.prototype.play).toHaveBeenCalled()
    expect(root.querySelector('canvas')).toBeNull()
    window.dispatchEvent(new HashChangeEvent('hashchange'))   // a late hashchange for the same address changes nothing
    expect(workRoots()[0]).toBe(waiting)
    app.destroy()
  })

  test('direct work address skips the world', () => {
    location.hash = '#/headsup'
    const app = startApp(root, seq, { fake }, debug)
    expect(started).toHaveLength(0)
    expect(workRoots()).toHaveLength(1)
    expect((workRoots()[0] as HTMLElement).style.visibility).not.toBe('hidden')
    app.destroy()
  })

  test('process address on the same work does not remount', () => {
    location.hash = '#/headsup'
    const app = startApp(root, seq, { fake }, debug)
    const first = workRoots()[0]
    go('#/headsup/process')
    expect(workRoots()).toHaveLength(1)
    expect(workRoots()[0]).toBe(first)
    expect(first.classList.contains('on-process')).toBe(true)
    go('#/headsup')
    expect(workRoots()[0]).toBe(first)
    expect(first.classList.contains('on-process')).toBe(false)
    app.destroy()
  })

  test('stop prevents late handoff', () => {
    const app = startApp(root, seq, { fake }, debug)
    const ctx = started[0]
    ctx.prepareHandoff()
    go('#/headsup/process')
    expect(stops).toBe(1)
    expect(workRoots()).toHaveLength(1)
    ctx.handoff()
    expect(workRoots()).toHaveLength(1)
    expect(location.hash).toBe('#/headsup/process')
    expect(stops).toBe(1)
    app.destroy()
  })

  test('prepareHandoff after stop mounts nothing', () => {
    const app = startApp(root, seq, { fake }, debug)
    const ctx = started[0]
    go('#/headsup/process')
    expect(workRoots()).toHaveLength(1)
    const target = ctx.prepareHandoff()
    expect(target.video).toEqual({ left: 0, top: 0, width: 0, height: 0 })
    expect(workRoots()).toHaveLength(1)
    app.destroy()
  })

  test('the empty world layer never blocks the work page', () => {
    location.hash = '#/headsup'
    const app = startApp(root, seq, { fake }, debug)
    const layer = root.querySelector<HTMLElement>('.world-layer')!
    expect(layer.style.pointerEvents).toBe('none')
    app.destroy()
  })

  test('going back to the world from a work starts it fresh', () => {
    location.hash = '#/headsup'
    const app = startApp(root, seq, { fake }, debug)
    go('#/')
    expect(started).toHaveLength(1)
    expect(workRoots()).toHaveLength(0)
    app.destroy()
  })
})
