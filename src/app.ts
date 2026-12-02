// Switches between worlds and works by address, and runs the in-page handoff from a world to its work.
import type { Sequence } from './content.ts'
import { nextWorldHash, parseRoute, routeToHash, type Route } from './router.ts'
import type { HandoffTarget, StartWorld, WorldInstance } from './worlds/world.ts'
import { mountWork, type WorkView } from './works/workView.ts'

type Debug = { test: boolean; floor: boolean }

type Current =
  | { kind: 'none' }
  | { kind: 'world'; route: Route; kill(): void }
  | { kind: 'work'; route: Route & { kind: 'work' }; view: WorkView }

const sameRoute = (a: Route, b: Route) => routeToHash(a) === routeToHash(b)

export function startApp(root: HTMLElement, seq: Sequence, worlds: Record<string, StartWorld>, debug: Debug): { destroy(): void } {
  const workLayer = document.createElement('div')
  const worldLayer = document.createElement('div')
  workLayer.className = 'work-layer'
  worldLayer.className = 'world-layer'
  Object.assign(workLayer.style, { position: 'fixed', inset: '0', zIndex: '1' })
  // the layer itself lets clicks through (it stays on top, empty, after a handoff); a world's own root takes them
  Object.assign(worldLayer.style, { position: 'fixed', inset: '0', zIndex: '2', pointerEvents: 'none' })
  root.append(workLayer, worldLayer)

  let current: Current = { kind: 'none' }

  function workOptions(slug: string, waiting: boolean) {
    return {
      waiting,
      nextHref: nextWorldHash(slug, seq),
      processHref: routeToHash({ kind: 'work', slug, process: true }),
      backHref: routeToHash({ kind: 'work', slug, process: false }),
    }
  }

  function teardown() {
    if (current.kind === 'world') current.kill()
    else if (current.kind === 'work') current.view.destroy()
    current = { kind: 'none' }
  }

  function showWork(route: Route & { kind: 'work' }) {
    const work = seq.works.find(w => w.slug === route.slug)!
    const view = mountWork(workLayer, work, workOptions(work.slug, false))
    view.setProcess(route.process)
    current = { kind: 'work', route, view }
  }

  function showWorld(route: Route & { kind: 'world' }) {
    const worldContent = seq.worlds[route.index]
    const work = seq.works[route.index]
    const start = worlds[worldContent.key]
    const workRoute = { kind: 'work' as const, slug: work.slug, process: false }
    if (!start) return showWork(workRoute)

    let alive = true
    let pending: WorkView | null = null
    let instance: WorldInstance | null = null
    const prepare = () => (pending ??= mountWork(workLayer, work, workOptions(work.slug, true)))

    instance = start({
      container: worldLayer,
      world: worldContent,
      work,
      debug,
      prepareHandoff(): HandoffTarget {
        const none = { left: 0, top: 0, width: 0, height: 0 }
        if (!alive) return { video: none, title: none }   // a stopped world gets nothing mounted
        const view = prepare()
        return { video: view.introRect(), title: view.titleRect() }
      },
      handoff() {
        if (!alive) return
        alive = false
        const view = prepare()
        instance?.stop()
        worldLayer.replaceChildren()
        view.reveal()
        current = { kind: 'work', route: workRoute, view }
        history.replaceState(history.state, '', routeToHash(workRoute))
      },
    })
    current = {
      kind: 'world',
      route,
      kill() {
        if (!alive) return
        alive = false
        instance?.stop()
        worldLayer.replaceChildren()
        pending?.destroy()
      },
    }
  }

  function show(route: Route) {
    if (current.kind === 'work' && route.kind === 'work' && current.route.slug === route.slug) {
      current.view.setProcess(route.process)
      current.route = route
      return
    }
    teardown()
    if (route.kind === 'world') showWorld(route)
    else showWork(route)
  }

  function onHashChange() {
    const route = parseRoute(location.hash, seq)
    if (current.kind !== 'none' && sameRoute(current.route, route)) return
    show(route)
  }

  window.addEventListener('hashchange', onHashChange)
  show(parseRoute(location.hash, seq))

  return {
    destroy() {
      window.removeEventListener('hashchange', onHashChange)
      teardown()
      workLayer.remove()
      worldLayer.remove()
    },
  }
}
