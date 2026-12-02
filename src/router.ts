// Hash addresses: #/ (world 1), #/world/N, #/<slug>, #/<slug>/process.
import type { Sequence } from './content.ts'

export type Route = { kind: 'world'; index: number } | { kind: 'work'; slug: string; process: boolean }

const FIRST_WORLD: Route = { kind: 'world', index: 0 }

export function parseRoute(hash: string, seq: Sequence): Route {
  const parts = hash.replace(/^#?\/?/, '').split('/').filter(Boolean)
  if (parts.length === 0) return FIRST_WORLD
  if (parts[0] === 'world' && parts.length === 2) {
    const index = Number(parts[1]) - 1
    return Number.isInteger(index) && index >= 0 && index < seq.worlds.length ? { kind: 'world', index } : FIRST_WORLD
  }
  const work = seq.works.find(w => w.slug === parts[0])
  if (!work) return FIRST_WORLD
  if (parts.length === 1) return { kind: 'work', slug: work.slug, process: false }
  if (parts.length === 2 && parts[1] === 'process') return { kind: 'work', slug: work.slug, process: true }
  return FIRST_WORLD
}

export function routeToHash(route: Route): string {
  if (route.kind === 'world') return route.index === 0 ? '#/' : `#/world/${route.index + 1}`
  return route.process ? `#/${route.slug}/process` : `#/${route.slug}`
}

/** Where the "next" link on a work page leads; null while there is no other world to go to. */
export function nextWorldHash(slug: string, seq: Sequence): string | null {
  if (seq.worlds.length < 2) return null
  const i = seq.works.findIndex(w => w.slug === slug)
  if (i < 0) return null
  const next = i + 1 < seq.worlds.length ? i + 1 : 0
  return routeToHash({ kind: 'world', index: next })
}
