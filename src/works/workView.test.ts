// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import type { WorkContent } from '../content.ts'
import { mountWork } from './workView.ts'

const work: WorkContent = {
  slug: 'headsup', order: 1, title: 'HeadsUp', year: '2026',
  before: 'Freshly cast', after: 'Colonised',
  beforeImage: '/a/before.webp', beforeAlt: 'before alt', afterImage: '/a/after.webp', afterAlt: 'after alt',
  introVideo: '/a/intro.mp4', introAlt: 'intro alt', firstFrame: '/a/frame0.webp',
  processHtml: '<p>Cycles are everywhere.</p>',
}
const opts = { waiting: false, nextHref: null, processHref: '#/headsup/process', backHref: '#/headsup' }

let container: HTMLElement
beforeEach(() => {
  container = document.createElement('div')
  document.body.appendChild(container)
  vi.spyOn(HTMLMediaElement.prototype, 'play').mockImplementation(() => Promise.resolve())
  vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {})
})
afterEach(() => { container.remove(); vi.restoreAllMocks() })

const slider = () => container.querySelector<HTMLElement>('[role="slider"]')!
const key = (k: string, shiftKey = false) => slider().dispatchEvent(new KeyboardEvent('keydown', { key: k, shiftKey, bubbles: true }))

describe('mountWork', () => {
  test('renders title and captions from content', () => {
    mountWork(container, work, opts)
    expect(container.querySelector('h1')!.textContent).toBe('HeadsUp')
    expect(container.textContent).toContain('Freshly cast')
    expect(container.textContent).toContain('Colonised')
  })

  test('slider keys', () => {
    mountWork(container, work, opts)
    key('ArrowRight'); expect(slider().getAttribute('aria-valuenow')).toBe('52')
    key('ArrowRight', true); expect(slider().getAttribute('aria-valuenow')).toBe('62')
    key('Home'); expect(slider().getAttribute('aria-valuenow')).toBe('0')
    key('End'); expect(slider().getAttribute('aria-valuenow')).toBe('100')
  })

  test('captions follow the slider', () => {
    mountWork(container, work, opts)
    const [before, after] = container.querySelectorAll('.caption .side-before, .caption .side-after')
    for (let i = 0; i < 5; i++) key('ArrowRight')           // 60
    expect(before.classList.contains('on')).toBe(false)
    key('ArrowRight')                                       // 62
    expect(before.classList.contains('on')).toBe(true)
    key('Home'); for (let i = 0; i < 20; i++) key('ArrowRight') // 40
    expect(after.classList.contains('on')).toBe(false)
    key('ArrowLeft')                                        // 38
    expect(after.classList.contains('on')).toBe(true)
  })

  test('video poster is the first frame', () => {
    mountWork(container, work, opts)
    expect(container.querySelector('video')!.getAttribute('poster')).toBe('/a/frame0.webp')
  })

  test('waiting mode holds the intro', () => {
    const view = mountWork(container, work, { ...opts, waiting: true })
    const root = view.el
    const video = container.querySelector('video')!
    expect(root.style.visibility).toBe('hidden')
    expect(video.autoplay).toBe(false)
    expect(HTMLMediaElement.prototype.play).not.toHaveBeenCalled()
    view.reveal()
    expect(root.style.visibility).not.toBe('hidden')
    expect(HTMLMediaElement.prototype.play).toHaveBeenCalled()
  })

  test('page chrome fades in after the handoff instead of popping in', async () => {
    const view = mountWork(container, work, { ...opts, waiting: true })
    expect(view.el.classList.contains('arriving')).toBe(true)
    view.reveal()
    await new Promise(r => setTimeout(r, 100))
    expect(view.el.classList.contains('arriving')).toBe(false)
  })

  test('a direct visit shows the page chrome at once', () => {
    const view = mountWork(container, work, opts)
    expect(view.el.classList.contains('arriving')).toBe(false)
  })

  test('no next link without a next world', () => {
    mountWork(container, work, opts)
    expect([...container.querySelectorAll('a')].some(a => a.textContent === 'Next')).toBe(false)
  })

  test('next link when there is a next world', () => {
    mountWork(container, work, { ...opts, nextHref: '#/world/2' })
    const next = [...container.querySelectorAll('a')].find(a => a.textContent === 'Next')
    expect(next?.getAttribute('href')).toBe('#/world/2')
  })

  test('setProcess toggles the process view', () => {
    const view = mountWork(container, work, opts)
    const section = container.querySelector<HTMLElement>('.process-view')!
    expect(view.el.classList.contains('on-process')).toBe(false)
    view.setProcess(true)
    expect(view.el.classList.contains('on-process')).toBe(true)
    expect(section.innerHTML).toContain('Cycles are everywhere.')
    const back = [...section.querySelectorAll('a')].find(a => a.textContent === 'Back')
    expect(back?.getAttribute('href')).toBe('#/headsup')
    view.setProcess(false)
    expect(view.el.classList.contains('on-process')).toBe(false)
  })

  test('destroy removes everything', () => {
    const view = mountWork(container, work, opts)
    view.destroy()
    expect(container.children.length).toBe(0)
  })
})
