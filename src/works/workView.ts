// The work page: intro time-lapse → before/after slider, plus the Process view.
// A port of the original HeadsUp.html. In "waiting" mode the page is laid out but hidden and the
// video holds its first frame, so a world can measure it and hand over without a visible cut.
import type { WorkContent } from '../content.ts'
import { COPY } from '../shared/copy.ts'
import { toRect, type Rect } from '../shared/rect.ts'
import './work.css'

export interface WorkView {
  el: HTMLElement
  introRect(): Rect
  titleRect(): Rect
  reveal(): void
  setProcess(on: boolean): void
  destroy(): void
}

export interface WorkOptions { waiting: boolean; nextHref: string | null; processHref: string; backHref: string }

function el<K extends keyof HTMLElementTagNameMap>(tag: K, attrs: Record<string, string> = {}, text?: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag)
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v)
  if (text !== undefined) e.textContent = text
  return e
}

export function mountWork(container: HTMLElement, work: WorkContent, opts: WorkOptions): WorkView {
  const root = el('div', { class: 'work intro' })

  // Process
  const toProcess = el('a', { class: 'nav-link top to-process', href: opts.processHref }, COPY.process)
  const processView = el('section', { class: 'process-view', 'aria-label': COPY.process, tabindex: '-1' })
  const back = el('a', { class: 'nav-link top', href: opts.backHref }, COPY.back)
  const article = el('article', { class: 'process' })
  article.appendChild(el('h2', { class: 'process-title' }, COPY.process))
  const body = el('div')
  body.innerHTML = work.processHtml
  article.appendChild(body)
  processView.append(back, article)

  // Intro video + slider
  const frame = el('div', { class: 'frame' })
  const video = el('video', { class: 'intro-video', src: work.introVideo, poster: work.firstFrame, 'aria-label': work.introAlt, playsinline: '', preload: 'auto' })
  video.muted = true
  video.playsInline = true
  video.autoplay = !opts.waiting
  const stage = el('div', { class: 'stage', tabindex: '0', role: 'slider', 'aria-label': `Compare ${work.title} ${work.before.toLowerCase()} and ${work.after.toLowerCase()}`, 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': '50' })
  stage.append(
    el('img', { class: 'after', alt: work.afterAlt, src: work.afterImage, draggable: 'false' }),
    el('img', { class: 'before', alt: work.beforeAlt, src: work.beforeImage, draggable: 'false' }),
  )
  const divider = el('div', { class: 'divider' })
  divider.innerHTML = '<div class="handle"><svg viewBox="0 0 16 16"><path d="M5.5 4 1.5 8l4 4M10.5 4l4 4-4 4"/></svg></div>'
  stage.appendChild(divider)
  frame.append(video, stage)

  // Caption
  const caption = el('div', { class: 'caption' })
  const capBefore = el('span', { class: 'side side-before' }, work.before)
  const title = el('h1', {}, work.title)
  const right = el('span', { class: 'right' })
  const capAfter = el('span', { class: 'side side-after' }, work.after)
  const skip = el('button', { class: 'skip', type: 'button' }, COPY.skip)
  right.append(capAfter, skip)
  caption.append(capBefore, title, right)

  root.append(toProcess, processView, frame, caption)
  if (opts.nextHref) root.appendChild(el('a', { class: 'nav-link next', href: opts.nextHref }, COPY.next))
  if (opts.waiting) { root.style.visibility = 'hidden'; root.classList.add('arriving') }
  container.appendChild(root)

  // Slider
  let pos = 50, dragging = false
  function set(p: number) {
    pos = Math.max(0, Math.min(100, p))
    stage.style.setProperty('--pos', pos + '%')
    stage.setAttribute('aria-valuenow', String(Math.round(pos)))
    capBefore.classList.toggle('on', pos > 60)
    capAfter.classList.toggle('on', pos < 40)
  }
  function fromEvent(e: PointerEvent) {
    const r = stage.getBoundingClientRect()
    if (r.width > 0) set((e.clientX - r.left) / r.width * 100)
  }
  stage.addEventListener('pointerdown', e => { dragging = true; stage.setPointerCapture?.(e.pointerId); fromEvent(e) })
  stage.addEventListener('pointermove', e => { if (dragging) fromEvent(e) })
  stage.addEventListener('pointerup', () => { dragging = false })
  stage.addEventListener('pointercancel', () => { dragging = false })
  stage.addEventListener('keydown', e => {
    const step = e.shiftKey ? 10 : 2
    const to = e.key === 'ArrowLeft' ? pos - step : e.key === 'ArrowRight' ? pos + step : e.key === 'Home' ? 0 : e.key === 'End' ? 100 : null
    if (to !== null) { set(to); e.preventDefault() }
  })
  set(50)

  // Intro: plays once (muted), then the comparison
  let finished = false, pauseTimer = 0
  function finish() {
    if (finished) return
    finished = true
    root.classList.remove('intro')
    pauseTimer = window.setTimeout(() => video.pause(), 900)
  }
  function play() {
    const p = video.play()
    if (p && typeof p.catch === 'function') p.catch(finish)
  }
  video.addEventListener('ended', finish)
  video.addEventListener('error', finish)
  skip.addEventListener('click', () => { finish(); stage.focus() })
  if (!opts.waiting) play()

  return {
    el: root,
    introRect: () => toRect(video.getBoundingClientRect()),
    titleRect: () => toRect(title.getBoundingClientRect()),
    reveal() {
      root.style.visibility = ''
      play()
      // the world's last frame showed only the head and the title: fade the rest of the page in
      requestAnimationFrame(() => requestAnimationFrame(() => root.classList.remove('arriving')))
    },
    setProcess(on: boolean) {
      root.classList.toggle('on-process', on)
      if (on) { finish(); processView.scrollTop = 0 }
    },
    destroy() {
      window.clearTimeout(pauseTimer)
      video.pause()
      root.remove()
    },
  }
}
