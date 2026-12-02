// The story of the block that holds HeadsUp: three counted hits crack it open; then the head waits
// until the halves have drifted clear, glides to the centre, and merges into the work's video.
import type { Hit } from './physics.ts'

export const STORY = { CRACK_SPEED: 140, COOLDOWN_S: 0.6, TO_CENTER_S: 3.4, MERGE_S: 6.5, HANDOFF_DELAY_S: 0.5, FREE_MARGIN: 20 } as const

export type Phase = 'whole' | 'split' | 'toCenter' | 'merge' | 'done'

export interface HeroStory { level: 0 | 1 | 2 | 3; phase: Phase; phaseT: number; cooldownUntil: number; stopped: boolean }

export function newStory(): HeroStory {
  return { level: 0, phase: 'whole', phaseT: 0, cooldownUntil: -Infinity, stopped: false }
}

export function registerHit(s: HeroStory, hit: Hit, t: number): 'crack1' | 'crack2' | 'split' | null {
  if (s.stopped || s.phase !== 'whole') return null
  if (!hit.a.hero && !hit.b.hero) return null
  if (hit.vrel <= STORY.CRACK_SPEED || t < s.cooldownUntil) return null
  s.cooldownUntil = t + STORY.COOLDOWN_S
  if (s.level === 0) { s.level = 1; return 'crack1' }
  if (s.level === 1) { s.level = 2; return 'crack2' }
  s.level = 3
  s.phase = 'split'
  s.phaseT = 0
  return 'split'
}

export function advance(s: HeroStory, dt: number, halvesClear: boolean): 'startCenter' | 'startMerge' | 'handoff' | null {
  if (s.stopped) return null
  s.phaseT += dt
  switch (s.phase) {
    case 'split':
      if (!halvesClear) return null
      s.phase = 'toCenter'; s.phaseT = 0
      return 'startCenter'
    case 'toCenter':
      if (s.phaseT < STORY.TO_CENTER_S) return null
      s.phase = 'merge'; s.phaseT = 0
      return 'startMerge'
    case 'merge':
      if (s.phaseT < STORY.MERGE_S + STORY.HANDOFF_DELAY_S) return null
      s.phase = 'done'
      return 'handoff'
    default:
      return null
  }
}

export const centerProgress = (s: HeroStory) =>
  s.phase === 'toCenter' ? Math.min(1, s.phaseT / STORY.TO_CENTER_S) : s.phase === 'merge' || s.phase === 'done' ? 1 : 0

export const mergeProgress = (s: HeroStory) =>
  s.phase === 'merge' ? Math.min(1, s.phaseT / STORY.MERGE_S) : s.phase === 'done' ? 1 : 0

export function stopStory(s: HeroStory): void { s.stopped = true }
