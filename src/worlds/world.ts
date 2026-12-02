// The contract every world implements. A world runs inside `container`; when its story ends it
// asks the app to prepare the work page underneath (to measure where things will be) and then
// hands over. After stop(), the app ignores any further calls from that world.
import type { WorkContent, WorldContent } from '../content.ts'
import type { Rect } from '../shared/rect.ts'

export interface HandoffTarget { video: Rect; title: Rect }

export interface WorldContext {
  container: HTMLElement
  world: WorldContent
  work: WorkContent
  prepareHandoff(): HandoffTarget
  handoff(): void
  debug: { test: boolean; floor: boolean }
}

export interface WorldInstance { stop(): void }

export type StartWorld = (ctx: WorldContext) => WorldInstance
